<div align="center">

# 🧠 NeuroSense

### EEG-Based Cognitive Stress & Mental Workload Detection Using Machine Learning

**From brain signals to meaningful computational insights.**

<br/>

<a href="https://neuro-sense-one.vercel.app/">
  <img src="https://img.shields.io/badge/EXPLORE_LIVE_DEMO-Visit_NeuroSense-0D9488?style=for-the-badge&logo=vercel&logoColor=white" />
</a>
<a href="https://github.com/snehashis-mukhopadhyay-04/NeuroSense">
  <img src="https://img.shields.io/badge/SOURCE_CODE-GitHub-181717?style=for-the-badge&logo=github&logoColor=white" />
</a>

<br/><br/>

<img src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white" />
<img src="https://img.shields.io/badge/Scikit--learn-F7931E?style=flat-square&logo=scikitlearn&logoColor=white" />
<img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" />
<img src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black" />
<img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" />

<br/><br/>

**88.40% Accuracy** &nbsp; • &nbsp; **97.22% Recall** &nbsp; • &nbsp; **23 Extracted Features**

</div>

---

## 01. Introduction

What if machine learning could help us understand patterns associated with cognitive stress and mental workload through brain activity?

**NeuroSense** explores this possibility using Electroencephalography (EEG) signals and machine learning.

The project combines EEG signal preprocessing, feature engineering, statistical feature selection, and supervised classification to investigate patterns associated with cognitive states.

The resulting machine learning pipeline is integrated into a web application, making the analysis workflow accessible through an interactive interface.

Rather than treating EEG analysis as an isolated research experiment, NeuroSense aims to connect signal processing, machine learning, and application development in one integrated system.

## 02. The Problem

Cognitive stress and mental workload are complex states that cannot be reliably understood through a single measurement.

EEG signals provide a way to study electrical activity in the brain. However, raw EEG recordings are noisy, multidimensional, and difficult to interpret directly.

NeuroSense addresses several technical challenges:

- Processing raw EEG recordings into usable signals.
- Extracting informative characteristics from EEG data.
- Identifying relevant features for classification.
- Developing a machine learning model for pattern recognition.
- Evaluating performance across different subjects.
- Integrating the trained model into an accessible application.

## 03. Project Highlights

| Component | Implementation |
|---|---|
| Primary Dataset | SAM-40 |
| Subjects | 40 |
| EEG Recordings | 480 |
| Signal Processing | Band-pass filtering and artifact handling |
| Feature Engineering | 23 time-domain and frequency-domain features |
| Feature Selection | ANOVA-based SelectKBest |
| Classification Model | Random Forest |
| Validation Strategy | GroupKFold |
| Backend | FastAPI |
| Frontend | React + Vite |

## 04. Machine Learning Architecture

The NeuroSense pipeline follows a structured sequence:

```text
              EEG DATASET
                   │
                   ▼
          EEG SIGNAL PREPROCESSING
          ├── Band-pass Filtering
          └── Artifact Handling
                   │
                   ▼
             FEATURE EXTRACTION
          ├── Time-domain Features
          └── Frequency-domain Features
                   │
                   ▼
             FEATURE SELECTION
              ANOVA SelectKBest
                   │
                   ▼
             RANDOM FOREST
                CLASSIFIER
                   │
                   ▼
             MODEL EVALUATION
                GroupKFold
                   │
                   ▼
            PREDICTION OUTPUT
                   │
                   ▼
             FASTAPI BACKEND
                   │
                   ▼
            REACT WEB APPLICATION
```

### A. EEG Signal Preprocessing

Raw EEG signals require preprocessing before they can be used effectively in machine learning.

The project incorporates:

- Band-pass filtering.
- Signal preprocessing.
- Artifact handling.

These steps help prepare the recordings for subsequent feature extraction.

### B. Feature Extraction

A total of **23 features** are extracted from the EEG recordings.

The features represent two broad categories:

- **Time-domain features:** Characteristics of signal behaviour over time.
- **Frequency-domain features:** Characteristics associated with the signal's frequency composition.

### C. Feature Selection

The project uses **ANOVA-based SelectKBest** to identify informative features.

This statistical feature-selection approach helps reduce the feature space and retain features relevant to the classification task.

### D. Classification

A **Random Forest Classifier** is used as the primary machine learning model.

Random Forest combines multiple decision trees to produce predictions and can model non-linear relationships within the extracted feature space.

### E. Subject-wise Evaluation

One important aspect of NeuroSense is its use of **GroupKFold cross-validation**.

EEG recordings belonging to the same subject can share subject-specific characteristics. A conventional random split may therefore produce overly optimistic results.

GroupKFold separates data by subject groups, helping evaluate how the model performs on subjects excluded from the corresponding training fold.

This makes the evaluation strategy particularly relevant to EEG-based machine learning.

## 05. Model Performance

The current reported evaluation results are:

<div align="center">

| Metric | Performance |
|:---:|:---:|
| **Accuracy** | **88.40%** |
| **Precision** | **86.92%** |
| **Recall** | **97.22%** |

</div>

### Understanding the Results

- **Accuracy – 88.40%:** Overall proportion of correct predictions.
- **Precision – 86.92%:** Proportion of positive predictions that were correct.
- **Recall – 97.22%:** Proportion of actual positive cases identified correctly.

These figures describe the current reported evaluation. They should be interpreted in the context of the dataset, class distribution, evaluation procedure, and prediction labels.

## 06. The Application

NeuroSense extends beyond model development by integrating the machine learning workflow into a web-based application.

The architecture combines a React frontend with a FastAPI backend and trained machine learning components.

<div align="center">

### Explore the Live Application

<a href="https://neuro-sense-one.vercel.app/">
  <img src="https://img.shields.io/badge/OPEN_NEUROSENSE-Live_Application-0D9488?style=for-the-badge&logo=vercel&logoColor=white" />
</a>

</div>

**Application:** [neuro-sense-one.vercel.app](https://neuro-sense-one.vercel.app/)

## 07. Technology Stack

| Layer | Technologies |
|---|---|
| Programming | Python |
| Numerical Computing | NumPy |
| Data Manipulation | Pandas |
| Signal Processing | SciPy |
| Machine Learning | Scikit-learn |
| Model Serialization | Joblib |
| Backend API | FastAPI |
| Frontend | React.js |
| Build Tool | Vite |
| Version Control | Git and GitHub |

## 08. Repository Structure

```text
NeuroSense/
│
├── backend/
│   └── Backend components
│
├── frontend/
│   └── React + Vite application
│
├── models/
│   └── Trained model assets
│
├── app.py
│
├── requirements.txt
│
├── .gitignore
│
└── README.md
```

## 09. Getting Started

### Prerequisites

Ensure that the following are installed:

- Python 3.x
- Node.js and npm
- Git

### Step 1 — Clone the Repository

```bash
git clone https://github.com/snehashis-mukhopadhyay-04/NeuroSense.git
```

```bash
cd NeuroSense
```

### Step 2 — Create a Python Environment

```bash
python -m venv venv
```

Activate the environment:

**Windows**

```bash
venv\Scripts\activate
```

**macOS / Linux**

```bash
source venv/bin/activate
```

### Step 3 — Install Python Dependencies

```bash
pip install -r requirements.txt
```

### Step 4 — Install Frontend Dependencies

```bash
cd frontend
npm install
```

Start the frontend using the development script configured in `frontend/package.json`.

> Backend startup commands and environment configuration should follow the current application entry point and project configuration.

## 10. Current Research Direction

NeuroSense is an evolving project, and the next phase focuses on improving the reliability and generalisation of EEG-based machine learning.

Current areas of exploration include:

**Cross-Dataset Evaluation**

Exploring additional EEG datasets, including the DREAMER database, to investigate how models perform across different data sources.

**Model Generalisation**

Studying whether learned patterns remain useful when evaluating recordings from previously unseen subjects.

**Feature Engineering**

Experimenting with alternative feature extraction and selection strategies.

**Model Development**

Investigating alternative machine learning approaches and comparing their performance under appropriate validation strategies.

**Application Development**

Continuing to improve the usability, accessibility, and transparency of the web application.

## 11. Limitations & Responsible Use

NeuroSense is an experimental machine learning project intended for educational and research purposes.

- Model predictions are not clinical diagnoses.
- EEG-based classification does not provide a definitive measurement of an individual's psychological state.
- Performance may vary across subjects, recording conditions, and datasets.
- Further independent validation is required before considering real-world clinical applications.

The project aims to communicate its results responsibly, with appropriate attention to privacy, consent, and the limitations of machine learning-based inference.

## 12. Author

<div align="center">

### Snehashis Mukhopadhyay

B.Tech — Computer Science and Engineering (Data Science)  
Heritage Institute of Technology, Kolkata

<a href="https://github.com/snehashis-mukhopadhyay-04">
  <img src="https://img.shields.io/badge/GitHub-Profile-181717?style=for-the-badge&logo=github" />
</a>
<a href="https://www.linkedin.com/in/snehashis-mukhopadhyay/">
  <img src="https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin" />
</a>

</div>

---

<div align="center">

### NeuroSense

**Turning EEG Signals into Meaningful Insights.**

If you find this project interesting, consider giving the repository a ⭐.

</div>
