# Repository Guidelines

## Project Structure & Module Organization
Keep the root lean; store runtime modules under `src/sushisyokunin/` with feature subpackages such as `src/sushisyokunin/training/`. Lesson content (YAML or JSON) lives in `curriculum/`, media in `assets/`, and helper utilities in `scripts/`. Mirror that layout in `tests/` so `tests/training/test_rolls.py` maps to `src/sushisyokunin/training/rolls.py`. Capture architecture decisions in `docs/` for future contributors.

## Build, Test, and Development Commands
Target Python 3.11. Create an isolated environment and install dependencies once `requirements.txt` exists:
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```
Add `make` or `just` shims in `scripts/` for repeatable tasks (e.g., `make lint`, `make serve`). Start interactive prototypes via `python -m sushisyokunin.app` after the entry point lands, and revise this section whenever tooling changes.

## Coding Style & Naming Conventions
Follow PEP 8 defaults: 4-space indentation, `snake_case` functions, `PascalCase` classes, and module names that match their directories. Type-hint public functions and prefer dataclasses for structured payloads. Format with `ruff format` and lint with `ruff check`; commit the shared `pyproject.toml` rule set alongside any adjustments.

## Testing Guidelines
Write unit tests with `pytest`, storing fixtures in `tests/conftest.py` and sample lesson payloads in `tests/data/`. Name files `test_<module>.py` and replicate the package path they exercise. Aim for ≥80 % line coverage once modules stabilize; mark slower scenarios with `@pytest.mark.slow` and gate them behind `pytest -m "not slow"` in CI configs.

## Commit & Pull Request Guidelines
Use present-tense, imperative commit subjects (e.g., “Add nigiri practice module”) and wrap bodies at 72 characters. Reference issues with `Refs #ID` or `Fixes #ID`. Pull requests should summarise scope, list validation commands, and include screenshots or terminal output when behaviour changes. Secure a peer review and pass automated checks before merging.

## Security & Configuration Tips
Never commit secrets or learner data; keep them in `.env` and document required variables in `docs/configuration.md`. Ensure `.gitignore` excludes local notebooks, exports, and virtual environments. When adding external datasets, pin their versions, verify checksums, and note provenance so future agents can reproduce the setup.
