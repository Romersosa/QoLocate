# QoLocate

**QoLocate: A Cross-Platform Mobile Application for Quality of Life Prediction using LLaMA 3.1 8B Instruct and all-MiniLM-L6-v2**

CS Thesis, Bachelor of Science in Computer Science, STI College Novaliches (December 2026)

**Proponents:**
- Kyle Jocas Del Fonso — Project Manager
- Romer Gian J. Sosa — Lead Programmer
- John Paul Castillo — System Analyst
- Matthew N. Espidol — Quality Assurance

**Adviser:** 
Ms. Juville Agpaoa

QoLocate computes a Quality of Life Index for the 17 cities and municipality of Metro Manila from open
government data across seven domains, ranks the cities by each user's profile, priorities and estimated
household budget, and explains the results in plain language with LLaMA 3.1 8B Instruct.

## Repository layout

```
QoLocate/
  CS_THESIS_Project.txt              project details, stack, how to run
  CS_THESIS_Project_Manuscript.pdf   full thesis manuscript
  Source_Code/
    mobile/    React Native (Expo) app
    backend/   FastAPI API (scoring, recommendations, AI)
    admin/     React + Vite admin panel and landing page
    scripts/   helper scripts
```

## Live system

- Landing page and APK download: https://qolocate.vercel.app
- Backend API: https://qolocate.onrender.com/api/v1

See `QoLocate/CS_THESIS_Project.txt` for setup steps. API keys are not included; copy each
`.env.example` to `.env` and fill in your own.
