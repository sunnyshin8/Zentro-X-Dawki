# Dawki ML data

The training pipeline downloads the 2022 CDC/NCHS National Hospital Ambulatory Medical Care
Survey (NHAMCS) emergency-department public-use archive from the official CDC host.

- Source: `https://ftp.cdc.gov/pub/health_statistics/nchs/datasets/NHAMCS/ed2022.zip`
- Documentation: `https://ftp.cdc.gov/pub/health_statistics/nchs/dataset_documentation/NHAMCS/doc22-ed-508.pdf`
- Purpose: research-only prototype for predicting whether the recorded ED triage level was 1 or 2
  among visits with an initial temperature measurement.

Raw and processed datasets are intentionally ignored by Git. Run `scripts/fetch_nhamcs_2022.sh`
and `scripts/train.py` to reproduce the model artifact and evaluation report.

This dataset represents emergency-department visits in the United States and is not a fever-specific
cohort. It is not sufficient for clinical deployment, diagnosis, or autonomous triage.
