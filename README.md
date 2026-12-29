<p align="center">
  <img src="assets/cover.webp" alt="PulmoScan AI" width="640">
</p>

# PulmoScan AI

**Upload a chest X-ray and get a tuberculosis screening result, with a heatmap of where the model looked.**

A team hackathon project (Datanyx, Hyderabad). This is my fork of the [team repository](https://github.com/MOHD-OMER/PulmoScanAI).

> [!WARNING]
> This is a research prototype, not a medical device. Don't use it to diagnose anyone.

## What it does

- **Screens the image.** A convolutional network gives a TB probability; 0.5 or more is reported as "Flagged as possible TB".
- **Shows its reasoning.** A Grad-CAM heatmap marks the areas that influenced the result.
- **Writes it up.** The result, heatmap and general advice can be downloaded as a PDF.

## How it works

```mermaid
flowchart LR
    A[Chest X-ray] --> B[Resize to<br/>224 × 224]
    B --> C[3 conv blocks<br/>32 · 64 · 128]
    C --> D[2 dense layers]
    D --> E[TB probability]
    C --> F[Grad-CAM<br/>heatmap]
    E --> G[Web page<br/>and PDF report]
    F --> G
```

The network is small and written from scratch in PyTorch, with about 25.8 million parameters. FastAPI serves both the model and the web page.

## Run it

You need Python 3.10 and [Git LFS](https://git-lfs.com), because the trained model is a 309 MB file.

```bash
git lfs install
git clone https://github.com/sa-wasay125/PulmoScanAI.git
cd PulmoScanAI
pip install -r requirements.txt
python main.py
```

Then open http://localhost:8000.

## API

| Endpoint | What it does |
|---|---|
| `POST /api/predict` | Takes an image as `file`; returns the label, probability and heatmap link |
| `POST /api/report` | Takes a prediction as JSON; returns a link to the PDF |
| `GET /api/health` | Says whether the model is loaded |

```bash
curl -F "file=@xray.png" http://localhost:8000/api/predict
```

## Limits

- **No accuracy is claimed.** The training code, data splits and test results aren't in this repository.
- **It doesn't check that the image is an X-ray.** Given random noise or a blank black image, it flagged possible TB with over 99% confidence.
- **"Severity" is not a medical measure.** It is calculated from the same model output as the probability, so only the API returns it; the web page and its PDF leave it out.
- **It isn't set up for patient data.** There is no login, and heatmaps and reports are saved as plain files.

## Files

| Path | What's there |
|---|---|
| `main.py` | The FastAPI app |
| `pulmoscan/models/` | The network |
| `pulmoscan/inference/` | Prediction and Grad-CAM |
| `pulmoscan/utils/` | The PDF report |
| `frontend/` | The web page |
| `saved_models/` | Trained weights (Git LFS) |

## Credits and license

Datasets named by the team: Shenzhen TB and NIH Chest X-ray. Built with PyTorch, FastAPI, OpenCV and ReportLab. See [LICENSE.md](LICENSE.md) for the terms.
