<div align="center">
  <h1>🛡️ Securex</h1>
  <p><h3>Adaptive Deception System</h3></p>
  <p><strong>Detect, deceive, and analyze cyber attackers with intelligent honeypots and progressive deception.</strong></p>
</div>

<br />

## 📖 Overview

**Securex** is an adaptive honeypot system that detects, deceives, and analyzes cyber attackers. Using progressive deception, AI threat classification, and secure blockchain-inspired logging, it engages threats to gather intelligence and waste attacker resources rather than immediately blocking them.

Instead of a traditional defense that blocks an attacker at the gate, **Securex** lets them in—into a trap. It presents realistic vulnerabilities, collects forensics as they attempt to exploit them, and dynamically adapts to stall their progress.

---

## ✨ Key Features

- **🎭 Progressive Deception**  
  Presents realistic, multi-stage application and database error responses to attacks (like SQLi or XSS), encouraging the attacker to keep trying while their session and behavior are tracked.

- **🤖 AI-Based Threat Detection**  
  Utilizes machine learning (TensorFlow) to classify attacks on the fly, automatically assigning threat scores ranging from *Trusted* to *Critical* based on behavioral patterns.

- **🔗 Secure Forensic Logging**  
  Every action an attacker takes is securely logged using cryptographic hashing (SHA-256). This blockchain-inspired, tamper-evident format ensures the absolute integrity of collected forensic evidence.

- **⏱️ Adaptive Tarpit**  
  When repeated malicious activity is detected, the system applies progressive delays. This slows down attackers without impacting legitimate users or exhausting server resources.

- **🌍 Real-Time Intelligence Dashboard**  
  An interactive, visually rich admin dashboard that provides real-time attack statistics, geographic origin visualization (via Globe.gl), and live threat scoring.

---

## 🏗️ System Architecture

### 🖥️ Frontend
- **React** & **Vite**: Lightning-fast, modern UI.
- **Material-UI**: Crisp, responsive component design.
- **Chart.js & Globe.gl**: Dynamic data visualization for threat intelligence mapping.

### ⚙️ Backend
- **Python** & **FastAPI**: High-performance, asynchronous REST APIs driving the deception logic.
- **TensorFlow**: Powering the behavior analysis and classification models.
- **JWT Authentication**: Secure access controls for admin management.

### 🗄️ Database
- **MongoDB**: Schema-flexible, high-speed storage for attack logs, persistent session tracking, and analytics.

---

## 🔄 How It Works

1. 🪤 **The Trap is Set**: An attacker discovers and interacts with a seemingly vulnerable web interface.
2. 🧠 **Analysis Begins**: The input is instantly analyzed by the ML engine to classify the attack type.
3. 🎭 **Deception Activated**: Securex responds with tailored, deceptive feedback (e.g., fake database errors) to hook the attacker.
4. 📈 **Threat Assessment**: The attacker's risk level is calculated and a threat score is assigned.
5. 🔒 **Secure the Evidence**: Actions are cryptographically hashed and stored in the tamper-evident log database.
6. 👁️ **Admin Oversight**: Administrators monitor the entire engagement in real-time via the intelligence dashboard.

---

## 🚀 Getting Started

To get a local instance of Securex running for development and testing:

1. Clone the repository:
   ```bash
   git clone https://github.com/shubham8217/Securex.git
   cd Securex
   ```

2. Start the Backend server `(FastApi / Python)` present in `Backend` directory.
   - Configure a virtual environment, install dependencies from `requirements.txt`, and run using Uvicorn.

3. Start the Frontend dashboard `(React / Vite)` present in `frontend` directory.
   - Install dependencies using `npm install` and start the server using `npm run dev`.

---

## 🔮 Roadmap

- Advanced AI models predicting subsequent attack vectors.
- Automated deployment sizing with Docker and Kubernetes.
- Native SIEM capability integration.
- Expanded honeypot topologies and service emulations.

---

## 📄 License
This project is licensed under the **MIT License**.

<div align="center">
  <i>Turn the tables on cyber attackers with intelligent deception.</i>
</div>
