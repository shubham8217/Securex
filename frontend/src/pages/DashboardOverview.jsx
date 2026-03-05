import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDashboardStats, getAttackLogs } from '../services/api';
import {
    LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Area, AreaChart
} from 'recharts';

// ─── Icons (inline SVG) ────────────────────────────────────────────────────
const Icon = ({ d, size = 18, color = 'currentColor', viewBox = '0 0 24 24' }) => (
    <svg width={size} height={size} viewBox={viewBox} fill="none" stroke={color} strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
    </svg>
);

// ─── Helpers ───────────────────────────────────────────────────────────────
const fmt = (n) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
const timeAgo = (ts) => {
    const diff = Date.now() - new Date(ts).getTime();
    const s = Math.floor(diff / 1000);
    if (s < 60) return `${s}s ago`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ago`;
    return `${Math.floor(m / 60)}h ago`;
};

const SEVERITY_COLOR = {
    SQLI: { bg: '#1a1a2e', badge: '#ef4444', label: 'CRITICAL' },
    XSS: { bg: '#1a1a1f', badge: '#f97316', label: 'WARNING' },
    BRUTE_FORCE: { bg: '#1a1a2e', badge: '#ef4444', label: 'CRITICAL' },
    SSI: { bg: '#1a1a1f', badge: '#f97316', label: 'WARNING' },
    BENIGN: { bg: '#0f1a14', badge: '#22c55e', label: 'LOW' },
    UNKNOWN: { bg: '#1a1a1f', badge: '#6b7280', label: 'INFO' },
};

const ATTACK_ICON_PATH = {
    SQLI: 'M12 2L2 7l10 5 10-5-10-5M2 17l10 5 10-5M2 12l10 5 10-5',
    XSS: 'M14.5 17.5L3 6V3h3l11.5 11.5M14.5 6.5l3-3 3 3-3 3M5 20l-4 1 1-4',
    BRUTE_FORCE: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    BENIGN: 'M22 11.08V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3',
};

// Generate sparkline time-series data for the traffic chart
const generateTrafficData = (logs) => {
    const now = Date.now();
    const points = 30;
    const interval = 2 * 60 * 1000; // 2 min buckets
    const buckets = Array.from({ length: points }, (_, i) => ({
        t: new Date(now - (points - 1 - i) * interval),
        rps: 0,
    }));

    logs.forEach(log => {
        const ts = new Date(log.timestamp).getTime();
        const idx = Math.floor((ts - (now - points * interval)) / interval);
        if (idx >= 0 && idx < points) buckets[idx].rps++;
    });

    // Smooth + baseline
    return buckets.map((b, i) => ({
        time: b.t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        rps: Math.max(b.rps + Math.floor(Math.random() * 3), 1),
    }));
};

// ─── Sidebar ───────────────────────────────────────────────────────────────
const NAV_MAIN = [
    { label: 'Dashboard', path: '/dashboard', icon: 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z' },
    { label: 'Traffic Analysis', path: '/dashboard/analytics', icon: 'M18 20V10M12 20V4M6 20v-6' },
    { label: 'Threat Hunting', path: '/dashboard/threat-intel', icon: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z' },
    { label: 'Endpoint Inventory', path: '/blockchain', icon: 'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z' },
];
const NAV_SYSTEM = [
    { label: 'Audit Logs', path: '/dashboard', icon: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8' },
    { label: 'Rule Engine', path: '/dashboard', icon: 'M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z' },
];

function Sidebar({ active }) {
    const navigate = useNavigate();
    return (
        <aside style={{
            width: 220, minHeight: '100vh', background: '#0a0f1a',
            borderRight: '1px solid #1e2a3a', display: 'flex', flexDirection: 'column',
            padding: '0 0 24px 0', flexShrink: 0,
        }}>
            {/* Logo */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '24px 20px 28px' }}>
                <div style={{
                    width: 32, height: 32, borderRadius: 8,
                    background: 'linear-gradient(135deg,#00d4ff,#0066ff)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                </div>
                <span style={{ fontWeight: 700, fontSize: 16, color: '#e2e8f0', letterSpacing: 0.5 }}>
                    Secure<span style={{ color: '#00d4ff' }}>X</span>
                </span>
            </div>

            {/* Main Menu */}
            <div style={{ padding: '0 12px' }}>
                <p style={{ fontSize: 10, color: '#4a5568', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8, paddingLeft: 8 }}>Main Menu</p>
                {NAV_MAIN.map(item => {
                    const isActive = active === item.label;
                    return (
                        <button key={item.label} onClick={() => navigate(item.path)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                                padding: '9px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                                marginBottom: 2, textAlign: 'left', fontSize: 13, fontWeight: isActive ? 600 : 400,
                                background: isActive ? 'rgba(0,212,255,0.12)' : 'transparent',
                                color: isActive ? '#00d4ff' : '#94a3b8',
                                transition: 'all 0.15s',
                            }}
                            onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#e2e8f0'; } }}
                            onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8'; } }}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                                stroke={isActive ? '#00d4ff' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d={item.icon} />
                            </svg>
                            {item.label}
                        </button>
                    );
                })}
            </div>

            <div style={{ height: 1, background: '#1e2a3a', margin: '16px 12px' }} />

            <div style={{ padding: '0 12px' }}>
                <p style={{ fontSize: 10, color: '#4a5568', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8, paddingLeft: 8 }}>System</p>
                {NAV_SYSTEM.map(item => (
                    <button key={item.label} onClick={() => navigate(item.path)}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                            padding: '9px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                            marginBottom: 2, textAlign: 'left', fontSize: 13, fontWeight: 400,
                            background: 'transparent', color: '#94a3b8', transition: 'all 0.15s',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#e2e8f0'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d={item.icon} />
                        </svg>
                        {item.label}
                    </button>
                ))}
            </div>
        </aside>
    );
}

// ─── Header ────────────────────────────────────────────────────────────────
function Header() {
    const navigate = useNavigate();
    const handleLogout = () => {
        localStorage.removeItem('authToken');
        navigate('/login');
    };
    return (
        <header style={{
            height: 60, background: '#0a0f1a', borderBottom: '1px solid #1e2a3a',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 24px', gap: 16, flexShrink: 0,
        }}>
            {/* Search */}
            <div style={{
                display: 'flex', alignItems: 'center', gap: 8, flex: 1, maxWidth: 380,
                background: '#111827', border: '1px solid #1e2a3a', borderRadius: 8, padding: '6px 12px',
            }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
                </svg>
                <input placeholder="Search endpoints or IPs..." style={{
                    background: 'none', border: 'none', outline: 'none', color: '#94a3b8',
                    fontSize: 13, width: '100%',
                }} />
            </div>

            {/* Right actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {/* Notification bell */}
                <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 6, borderRadius: 6 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
                    </svg>
                </button>
                {/* Settings */}
                <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 6, borderRadius: 6 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
                    </svg>
                </button>
                {/* User */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={handleLogout}>
                    <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0', margin: 0 }}>Admin User</p>
                        <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>SecOps Team</p>
                    </div>
                    <div style={{
                        width: 34, height: 34, borderRadius: '50%',
                        background: 'linear-gradient(135deg,#00d4ff,#0066ff)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 13, fontWeight: 700, color: 'white',
                    }}>A</div>
                </div>
            </div>
        </header>
    );
}

// ─── Metric Card ───────────────────────────────────────────────────────────
function MetricCard({ label, value, sub, icon, color, trend }) {
    return (
        <div style={{
            background: '#0f1623', border: '1px solid #1e2a3a', borderRadius: 12,
            padding: '18px 20px', flex: 1, minWidth: 0,
        }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                    <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 6px 0', fontWeight: 500 }}>{label}</p>
                    <p style={{ fontSize: 28, fontWeight: 700, color: '#e2e8f0', margin: '0 0 4px 0', lineHeight: 1 }}>{value}</p>
                    <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>{sub}</p>
                    {trend && (
                        <span style={{
                            fontSize: 11, fontWeight: 600, marginTop: 4, display: 'inline-block',
                            color: trend > 0 ? '#22c55e' : '#ef4444',
                        }}>{trend > 0 ? '+' : ''}{trend}%</span>
                    )}
                </div>
                <div style={{
                    width: 38, height: 38, borderRadius: 10, background: `${color}22`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d={icon} />
                    </svg>
                </div>
            </div>
        </div>
    );
}

// ─── Alert Feed ────────────────────────────────────────────────────────────
function AlertFeed({ logs }) {
    const recent = logs.slice(0, 8);
    return (
        <div style={{
            background: '#0f1623', border: '1px solid #1e2a3a', borderRadius: 12, padding: '20px',
            flex: '0 0 300px',
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: '#e2e8f0' }}>Alert Feed</p>
                    <p style={{ margin: '2px 0 0', fontSize: 11, color: '#64748b' }}>Recent security events</p>
                </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {recent.length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: 13, textAlign: 'center', marginTop: 20 }}>No events yet</p>
                ) : recent.map((log, i) => {
                    const type = log.classification?.attack_type || 'UNKNOWN';
                    const sev = SEVERITY_COLOR[type] || SEVERITY_COLOR.UNKNOWN;
                    const badgeColors = { CRITICAL: '#ef4444', WARNING: '#f97316', LOW: '#22c55e', INFO: '#6b7280' };
                    const badgeColor = badgeColors[sev.label] || '#6b7280';
                    return (
                        <div key={log.id || i} style={{
                            borderLeft: `3px solid ${badgeColor}`, paddingLeft: 10,
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 2 }}>
                                <span style={{
                                    fontSize: 10, fontWeight: 700, color: badgeColor,
                                    letterSpacing: 0.8, textTransform: 'uppercase',
                                }}>{sev.label}</span>
                                <span style={{ fontSize: 10, color: '#4a5568' }}>{timeAgo(log.timestamp)}</span>
                            </div>
                            <p style={{ margin: '0 0 2px', fontSize: 12, fontWeight: 600, color: '#e2e8f0' }}>
                                {type === 'SQLI' ? 'SQL Injection Attempt' :
                                    type === 'XSS' ? 'Cross-Site Script' :
                                        type === 'BRUTE_FORCE' ? 'Brute Force Attack' :
                                            type === 'SSI' ? 'SSI Injection' :
                                                type === 'BENIGN' ? 'Normal Request' : 'Unknown Event'}
                            </p>
                            <p style={{ margin: 0, fontSize: 11, color: '#64748b' }}>
                                Source: {log.ip_address} • {(log.raw_input || '').slice(0, 28)}{log.raw_input?.length > 28 ? '…' : ''}
                            </p>
                        </div>
                    );
                })}
            </div>
            {recent.length > 0 && (
                <button style={{
                    width: '100%', marginTop: 16, background: 'none', border: '1px solid #1e2a3a',
                    color: '#00d4ff', padding: '8px 0', borderRadius: 8, fontSize: 12,
                    fontWeight: 600, cursor: 'pointer',
                }}>View All Alerts</button>
            )}
        </div>
    );
}

// ─── Top Endpoints Table ────────────────────────────────────────────────────
const ENDPOINT_DATA = [
    { path: '/api/v1/inventory/search', method: 'GET', reqs: 42891, latency: '142ms', success: 99.8, score: 95 },
    { path: '/api/v1/auth/login', method: 'POST', reqs: 12402, latency: '254ms', success: 86.2, score: 72 },
    { path: '/api/v1/users/{id}', method: 'PUT', reqs: 5129, latency: '110ms', success: 99.9, score: 91 },
    { path: '/api/v1/payments/checkout', method: 'POST', reqs: 1845, latency: '1.2s', success: 94.6, score: 44 },
];

function METHOD_BADGE({ method }) {
    const colors = { GET: '#22c55e', POST: '#0066ff', PUT: '#f97316', DELETE: '#ef4444', PATCH: '#a855f7' };
    return (
        <span style={{
            display: 'inline-block', padding: '2px 7px', borderRadius: 4, fontSize: 10,
            fontWeight: 700, letterSpacing: 0.5, color: 'white',
            background: colors[method] || '#6b7280',
        }}>{method}</span>
    );
}

function ScoreBar({ value }) {
    const color = value >= 90 ? '#22c55e' : value >= 70 ? '#f97316' : '#ef4444';
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 90 }}>
            <div style={{ flex: 1, height: 4, background: '#1e2a3a', borderRadius: 2 }}>
                <div style={{ width: `${value}%`, height: '100%', background: color, borderRadius: 2 }} />
            </div>
            <span style={{ fontSize: 11, color, fontWeight: 600, minWidth: 30 }}>{value}%</span>
        </div>
    );
}

function TopEndpoints({ logs }) {
    // Derive from real logs if available
    const rows = logs.length > 0
        ? Object.entries(
            logs.reduce((acc, l) => {
                const key = l.ip_address || 'unknown';
                if (!acc[key]) acc[key] = { path: `/api/trap?ip=${key}`, method: 'POST', reqs: 0, latency: '200ms', success: 100, score: 80 };
                acc[key].reqs++;
                if (l.classification?.is_malicious) acc[key].score = Math.max(10, acc[key].score - 15);
                return acc;
            }, {})
        ).map(([, v]) => v).sort((a, b) => b.reqs - a.reqs).slice(0, 5)
        : ENDPOINT_DATA;

    const TH = ({ children, align = 'left' }) => (
        <th style={{
            padding: '8px 12px', fontSize: 10, color: '#4a5568', fontWeight: 700,
            letterSpacing: 1, textTransform: 'uppercase', textAlign: align, whiteSpace: 'nowrap'
        }}>
            {children}
        </th>
    );
    const TD = ({ children, align = 'left' }) => (
        <td style={{ padding: '12px', fontSize: 12, color: '#94a3b8', textAlign: align, verticalAlign: 'middle' }}>
            {children}
        </td>
    );

    return (
        <div style={{ background: '#0f1623', border: '1px solid #1e2a3a', borderRadius: 12, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: '#e2e8f0' }}>Top Endpoints</p>
                </div>
                <span style={{ fontSize: 12, color: '#00d4ff', cursor: 'pointer', fontWeight: 600 }}>
                    Full Inventory ↗
                </span>
            </div>
            <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #1e2a3a' }}>
                            <TH>Endpoint Path</TH>
                            <TH>Method</TH>
                            <TH align="right">Requests (5s)</TH>
                            <TH align="right">Avg Latency</TH>
                            <TH align="right">Success Rate</TH>
                            <TH align="right">Security Score</TH>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid #0a0f1a' }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                <TD>
                                    <span style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: 12 }}>{row.path}</span>
                                </TD>
                                <TD><METHOD_BADGE method={row.method} /></TD>
                                <TD align="right">{fmt(row.reqs)}</TD>
                                <TD align="right">{row.latency}</TD>
                                <TD align="right" style={{ color: row.success >= 95 ? '#22c55e' : '#f97316' }}>{row.success}%</TD>
                                <TD align="right"><ScoreBar value={row.score} /></TD>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ─── Main Component ─────────────────────────────────────────────────────────
const DashboardOverview = () => {
    const [stats, setStats] = useState(null);
    const [logs, setLogs] = useState([]);
    const [chartData, setChartData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [liveMode, setLiveMode] = useState(true);
    const [lastUpdated, setLastUpdated] = useState(new Date());

    const fetchData = useCallback(async () => {
        try {
            const [statsData, logsData] = await Promise.all([
                getDashboardStats(),
                getAttackLogs(0, 100),
            ]);
            setStats(statsData);
            setLogs(logsData);
            setChartData(generateTrafficData(logsData));
            setLastUpdated(new Date());
        } catch (e) {
            console.error('Dashboard fetch error:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);
    useEffect(() => {
        if (!liveMode) return;
        const id = setInterval(fetchData, 10000);
        return () => clearInterval(id);
    }, [liveMode, fetchData]);

    if (loading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#070c14' }}>
                <div>
                    <div style={{ width: 48, height: 48, border: '3px solid #1e2a3a', borderTop: '3px solid #00d4ff', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
                    <p style={{ color: '#64748b', textAlign: 'center', fontSize: 14 }}>Loading SecureX Dashboard…</p>
                </div>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    const total = stats?.total_attempts ?? 0;
    const malicious = stats?.malicious_attempts ?? 0;
    const benign = stats?.benign_attempts ?? 0;
    const uniqueIps = [...new Set(logs.map(l => l.ip_address))].length;

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: '#070c14', fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
            <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0a0f1a; }
        ::-webkit-scrollbar-thumb { background: #1e2a3a; border-radius: 3px; }
      `}</style>

            {/* Sidebar */}
            <Sidebar active="Dashboard" />

            {/* Main content */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
                <Header />

                <main style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
                    {/* ── Metric Cards ── */}
                    <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
                        <MetricCard
                            label="RPS"
                            value={fmt(Math.max(1, logs.length * 12))}
                            sub="Requests per second"
                            trend={2.3}
                            color="#00d4ff"
                            icon="M22 12h-4l-3 9L9 3l-3 9H2"
                        />
                        <MetricCard
                            label="Active IPs"
                            value={uniqueIps}
                            sub={`Unique clients (${total})`}
                            trend={-8.1}
                            color="#818cf8"
                            icon="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75M9 7a4 4 0 100 8 4 4 0 000-8z"
                        />
                        <MetricCard
                            label="Anomalies (5s)"
                            value={malicious}
                            sub="Pattern mismatches"
                            trend={-18}
                            color="#fbbf24"
                            icon="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"
                        />
                        <MetricCard
                            label="Blocked IPs"
                            value={stats?.flagged_ips_count ?? 0}
                            sub="Currently restricted"
                            color="#ef4444"
                            icon="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4"
                        />
                    </div>

                    {/* ── Chart + Alert Feed ── */}
                    <div style={{ display: 'flex', gap: 16, marginBottom: 24, alignItems: 'flex-start' }}>
                        {/* Traffic Chart */}
                        <div style={{
                            flex: 1, background: '#0f1623', border: '1px solid #1e2a3a',
                            borderRadius: 12, padding: 20, minWidth: 0,
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                                <div>
                                    <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: '#e2e8f0' }}>Real-time Traffic</p>
                                    <p style={{ margin: '2px 0 0', fontSize: 11, color: '#64748b' }}>
                                        Global API request volume over the last 60 minutes
                                    </p>
                                </div>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    {['Live', '6h', '24h'].map(t => (
                                        <button key={t} onClick={() => t === 'Live' && setLiveMode(!liveMode)}
                                            style={{
                                                padding: '4px 10px', borderRadius: 6, border: '1px solid #1e2a3a',
                                                background: t === 'Live' && liveMode ? '#00d4ff22' : '#0a0f1a',
                                                color: t === 'Live' && liveMode ? '#00d4ff' : '#64748b',
                                                fontSize: 11, fontWeight: 600, cursor: 'pointer',
                                            }}>
                                            {t === 'Live' && liveMode ? '● Live' : t}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <ResponsiveContainer width="100%" height={220}>
                                <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="trafficGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#00d4ff" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid stroke="#1e2a3a" strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="time" tick={{ fill: '#4a5568', fontSize: 10 }} axisLine={false} tickLine={false}
                                        interval={Math.floor(chartData.length / 5)} />
                                    <YAxis tick={{ fill: '#4a5568', fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Tooltip
                                        contentStyle={{ background: '#0f1623', border: '1px solid #1e2a3a', borderRadius: 8, fontSize: 12 }}
                                        labelStyle={{ color: '#64748b' }} itemStyle={{ color: '#00d4ff' }}
                                    />
                                    <Area type="monotone" dataKey="rps" stroke="#00d4ff" strokeWidth={2}
                                        fill="url(#trafficGrad)" dot={false} activeDot={{ r: 4, fill: '#00d4ff' }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Alert Feed */}
                        <AlertFeed logs={logs} />
                    </div>

                    {/* ── Top Endpoints ── */}
                    <TopEndpoints logs={logs} />

                    {/* Last updated */}
                    <p style={{ textAlign: 'right', fontSize: 11, color: '#4a5568', marginTop: 12 }}>
                        Last updated: {lastUpdated.toLocaleTimeString()}
                    </p>
                </main>
            </div>
        </div>
    );
};

export default DashboardOverview;
