# 🦎 Chameleon – Adaptive Deception System

> A cybersecurity honeypot system that detects, deceives, and analyzes attackers using progressive deception techniques, AI-based threat detection, and secure forensic logging.

---

## 📖 Overview

**Chameleon** is an adaptive cybersecurity system designed to **attract malicious users**, interact with them using realistic deceptive responses, and **collect intelligence** about their behavior.

Instead of immediately blocking attacks, the system engages attackers in multiple stages, wasting their time while securely logging their actions for analysis.

---

## 🎯 Project Goals

- Detect common web-based attacks  
- Mislead attackers using progressive deception  
- Collect and store attack evidence securely  
- Analyze threats using machine learning  
- Visualize attack activity in real time  

---

## ✨ Key Features

### 🎭 Progressive Deception
- Multi-stage deception for SQL Injection and XSS attacks  
- Realistic application and database error messages  
- Context-aware responses based on attacker input  
- Session tracking using IP and browser fingerprinting  

### 🤖 AI-Based Threat Detection
- Machine learning-based attack classification  
- Automatic threat scoring based on behavior  
- Detects SQL Injection, XSS, and brute-force attempts  

### 🔗 Secure Forensic Logging
- Cryptographic hashing (SHA-256) for all attack logs  
- Blockchain-inspired immutable logging  
- Ensures integrity and tamper detection  

### ⏱️ Adaptive Tarpit
- Progressive delays for repeated malicious behavior  
- Slows attackers without affecting legitimate users  
- Helps prevent resource exhaustion  

### 🌍 Monitoring Dashboard
- Real-time attack statistics  
- Geographic visualization of attack origins  
- Threat score and session analysis  
- Blockchain integrity verification view  

---

## 🏗️ System Architecture

### 🖥️ Frontend
- Built with **React**
- Interactive dashboard and data visualizations
- Command-based search and filtering

### ⚙️ Backend
- Developed using **FastAPI**
- Handles deception logic and ML analysis
- Provides secure REST APIs

### 🗄️ Database
- **MongoDB** for:
  - Attack logs  
  - Session data  
  - Analytics  

---

## 🛠️ Technology Stack

### Backend
- Python  
- FastAPI  
- TensorFlow  
- MongoDB  
- JWT Authentication  

### Frontend
- React  
- Material-UI  
- Chart.js  
- Globe.gl  
- Axios  

### Infrastructure
- Uvicorn  
- Vite  
- Blockchain-based logging concepts  

---

## 🔄 Working Flow

1. Attacker interacts with a fake vulnerable interface  
2. Input is analyzed and classified  
3. Deceptive responses are generated in stages  
4. Threat level is calculated  
5. Actions are logged securely  
6. Admin monitors activity via dashboard  

---

## 🔐 Security Highlights

- Secure admin authentication  
- Password hashing and access control  
- Rate limiting for brute-force prevention  
- Input validation on all APIs  
- Tamper-resistant forensic records  

---

## 📊 Attack Analysis

The system analyzes:
- Type of attack  
- Frequency and repetition  
- Geographic origin  
- Session behavior  
- Threat severity score  

Threat levels range from **Trusted** to **Critical**.

---

## 🔮 Future Enhancements

- Advanced AI models for attack prediction  
- Support for multiple honeypots  
- Docker and Kubernetes deployment  
- SIEM integration  
- Advanced reporting and analytics  

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 🙌 Conclusion

Chameleon demonstrates how **deception-based cybersecurity** can improve defense mechanisms by engaging attackers instead of immediately blocking them.  
The system combines AI, secure logging, and real-time monitoring to provide effective threat intelligence.

