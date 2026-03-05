from motor.motor_asyncio import AsyncIOMotorClient
from config import settings
from typing import List, Optional, Dict
from datetime import datetime, timedelta
import pymongo
from bson import ObjectId
import certifi
import logging
import uuid
from collections import deque

logger = logging.getLogger(__name__)

class Database:
    client: AsyncIOMotorClient = None
    connected: bool = False

db = Database()

# ============================================================
# IN-MEMORY FALLBACK STORE (used when MongoDB is unavailable)
# Stores up to 500 most recent attack log entries in RAM.
# ============================================================
_memory_store: deque = deque(maxlen=500)


def _save_to_memory(log_data: dict) -> str:
    """Save attack log to the in-memory store and return a generated ID."""
    entry = dict(log_data)
    if "id" not in entry or not entry["id"]:
        entry["id"] = str(uuid.uuid4())
    # Ensure timestamp is serializable
    if isinstance(entry.get("timestamp"), datetime):
        entry["timestamp"] = entry["timestamp"].isoformat()
    _memory_store.appendleft(entry)  # newest first
    return entry["id"]


def _get_memory_logs(skip: int = 0, limit: int = 100) -> List[dict]:
    """Return paginated logs from the in-memory store."""
    logs = list(_memory_store)
    return logs[skip: skip + limit]


def _get_memory_stats() -> dict:
    """Compute dashboard stats from the in-memory store."""
    logs = list(_memory_store)
    total = len(logs)
    malicious = sum(1 for l in logs if l.get("classification", {}).get("is_malicious", False))
    benign = total - malicious

    distribution: Dict[str, int] = {}
    geo_map: Dict[str, dict] = {}
    for log in logs:
        att = log.get("classification", {}).get("attack_type", "UNKNOWN")
        distribution[att] = distribution.get(att, 0) + 1

        geo = log.get("geo_location")
        if geo and geo.get("country"):
            key = f"{geo['country']}-{geo.get('city', '')}"
            if key not in geo_map:
                geo_map[key] = {**geo, "count": 0}
            geo_map[key]["count"] += 1

    geo_locations = sorted(geo_map.values(), key=lambda x: x["count"], reverse=True)[:50]

    return {
        "total_attempts": total,
        "malicious_attempts": malicious,
        "benign_attempts": benign,
        "attack_distribution": distribution,
        "top_attackers": [],
        "geo_locations": geo_locations,
    }


async def connect_to_mongo():
    """Connect to MongoDB with error handling"""
    try:
        db.client = AsyncIOMotorClient(
            settings.MONGODB_URL,
            serverSelectionTimeoutMS=5000  # 5 second timeout
        )
        
        # Test the connection
        await db.client.admin.command('ping')
        
        database = db.client[settings.DATABASE_NAME]
        
        # Create indexes
        await database.attack_logs.create_index([("timestamp", pymongo.DESCENDING)])
        await database.attack_logs.create_index([("ip_address", pymongo.ASCENDING)])
        await database.attack_logs.create_index([("classification.attack_type", pymongo.ASCENDING)])
        
        db.connected = True
        print("[OK] Connected to MongoDB successfully")
        logger.info("Connected to MongoDB")
        
    except Exception as e:
        db.connected = False
        print(f"[WARNING] Could not connect to MongoDB: {e}")
        print("[WARNING] Running in IN-MEMORY mode — attacks will be visible in dashboard but NOT persisted across restarts")
        print("[WARNING] To persist data: Install MongoDB or use MongoDB Atlas")
        print("   - Local: https://www.mongodb.com/try/download/community")
        print("   - Cloud: https://www.mongodb.com/cloud/atlas (FREE)")
        logger.warning(f"MongoDB connection failed: {e}")

async def close_mongo_connection():
    if db.client:
        db.client.close()
        print("Closed MongoDB connection")

def get_database():
    if not db.connected:
        return None
    return db.client[settings.DATABASE_NAME]

async def save_attack_log(log_data: dict) -> str:
    """Save attack log to MongoDB if connected, else in-memory store."""
    if not db.connected:
        log_id = _save_to_memory(log_data)
        logger.info(f"[In-Memory] Saved attack log {log_id}")
        return log_id
    
    try:
        database = get_database()
        result = await database.attack_logs.insert_one(log_data)
        return str(result.inserted_id)
    except Exception as e:
        logger.error(f"Error saving attack log to MongoDB: {e}")
        # Fallback to memory on MongoDB write failure
        return _save_to_memory(log_data)

async def get_attack_logs(skip: int, limit: int) -> List[dict]:
    """Get attack logs from MongoDB if connected, else in-memory store."""
    if not db.connected:
        return _get_memory_logs(skip, limit)
    
    try:
        database = get_database()
        cursor = database.attack_logs.find().sort("timestamp", pymongo.DESCENDING).skip(skip).limit(limit)
        logs = await cursor.to_list(length=limit)
        
        for log in logs:
            log["id"] = str(log["_id"])
            del log["_id"]
        return logs
    except Exception as e:
        logger.error(f"Error fetching attack logs: {e}")
        return _get_memory_logs(skip, limit)

async def get_attack_by_id(log_id: str) -> Optional[dict]:
    """Get specific attack log by ID"""
    if not db.connected:
        # Look up in memory store
        for log in _memory_store:
            if log.get("id") == log_id:
                return log
        return None
    
    try:
        database = get_database()
        log = await database.attack_logs.find_one({"_id": ObjectId(log_id)})
        if log:
            log["id"] = str(log["_id"])
            del log["_id"]
        return log
    except Exception as e:
        logger.error(f"Error fetching attack by ID: {e}")
        return None

async def get_dashboard_stats() -> dict:
    """Get dashboard statistics (uses in-memory data if MongoDB not connected)"""
    if not db.connected:
        return _get_memory_stats()
    
    try:
        database = get_database()
        
        total_attempts = await database.attack_logs.count_documents({})
        malicious_attempts = await database.attack_logs.count_documents({"classification.is_malicious": True})
        benign_attempts = await database.attack_logs.count_documents({"classification.is_malicious": False})
        
        # Aggregate attack distribution
        pipeline = [
            {"$group": {"_id": "$classification.attack_type", "count": {"$sum": 1}}}
        ]
        distribution_cursor = database.attack_logs.aggregate(pipeline)
        attack_distribution = {}
        async for doc in distribution_cursor:
            attack_distribution[doc["_id"]] = doc["count"]
            
        # Top attackers in last 24 hours
        last_24h = datetime.utcnow() - timedelta(hours=24)
        attacker_pipeline = [
            {"$match": {"timestamp": {"$gte": last_24h}, "classification.is_malicious": True}},
            {"$group": {
                "_id": "$ip_address", 
                "count": {"$sum": 1},
                "last_seen": {"$max": "$timestamp"}
            }},
            {"$sort": {"count": -1}},
            {"$limit": 10}
        ]
        top_attackers_cursor = database.attack_logs.aggregate(attacker_pipeline)
        top_attackers = []
        async for doc in top_attackers_cursor:
            top_attackers.append({
                "ip": doc["_id"],
                "count": doc["count"],
                "last_seen": doc["last_seen"]
            })
        
        # Geographic distribution of attacks
        geo_pipeline = [
            {"$match": {"geo_location": {"$ne": None}, "classification.is_malicious": True}},
            {"$group": {
                "_id": {
                    "country": "$geo_location.country",
                    "city": "$geo_location.city",
                    "latitude": "$geo_location.latitude",
                    "longitude": "$geo_location.longitude"
                },
                "count": {"$sum": 1}
            }},
            {"$sort": {"count": -1}},
            {"$limit": 50}
        ]
        geo_cursor = database.attack_logs.aggregate(geo_pipeline)
        geo_locations = []
        async for doc in geo_cursor:
            if doc["_id"]["country"]:
                geo_locations.append({
                    "country": doc["_id"]["country"],
                    "city": doc["_id"]["city"],
                    "latitude": doc["_id"]["latitude"],
                    "longitude": doc["_id"]["longitude"],
                    "count": doc["count"]
                })
            
        return {
            "total_attempts": total_attempts,
            "malicious_attempts": malicious_attempts,
            "benign_attempts": benign_attempts,
            "attack_distribution": attack_distribution,
            "top_attackers": top_attackers,
            "geo_locations": geo_locations
        }
    except Exception as e:
        logger.error(f"Error fetching dashboard stats: {e}")
        return _get_memory_stats()

async def get_logs_by_ip(ip_address: str) -> List[dict]:
    """Get all logs for a specific IP address"""
    if not db.connected:
        return [l for l in _memory_store if l.get("ip_address") == ip_address]
    
    try:
        database = get_database()
        cursor = database.attack_logs.find({"ip_address": ip_address}).sort("timestamp", pymongo.DESCENDING)
        logs = await cursor.to_list(length=None)
        for log in logs:
            log["id"] = str(log["_id"])
            del log["_id"]
        return logs
    except Exception as e:
        logger.error(f"Error fetching logs by IP: {e}")
        return [l for l in _memory_store if l.get("ip_address") == ip_address]
