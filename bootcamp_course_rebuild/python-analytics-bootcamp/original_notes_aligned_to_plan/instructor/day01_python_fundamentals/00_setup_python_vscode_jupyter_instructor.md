# Setup Guide: Python, VS Code, and Jupyter Notebooks

Use the matching student guide as a live walkthrough before Day 1. The goal is
not to teach every feature; it is to confirm that every learner can run a
Python script and a notebook cell with the same interpreter.

## Recommended sequence

1. Explain the four pieces: Python interpreter, VS Code, Python extension,
   and JupyterLab/Jupyter extension.
2. Give students time to install Python and verify it in a fresh terminal.
3. Install VS Code and the Microsoft Python extension.
4. Have everyone select an interpreter and run `hello.py`.
5. Install JupyterLab, run `jupyter lab`, and run one browser notebook cell.
6. Install the Microsoft Jupyter extension and run one `.ipynb` cell in VS
   Code.

## Commands to display

```text
# Windows: verify Python
py -3 --version

# macOS/Linux: verify Python
python3 --version

# Windows: install and launch JupyterLab
py -3 -m pip install jupyterlab
py -3 -m jupyter lab

# macOS/Linux: install and launch JupyterLab
python3 -m pip install jupyterlab
python3 -m jupyter lab
```

Use the `-m pip` form throughout. It reduces confusion when a computer has
more than one Python installation because the package is installed into the
interpreter named at the beginning of the command.

## Demonstration checkpoints

| Checkpoint | What students should be able to show |
| --- | --- |
| Python installation | A Python 3 version in a fresh terminal. |
| VS Code setup | Microsoft Python extension and a selected interpreter. |
| Script | `hello.py` prints `Hello, Python!` in the integrated terminal. |
| Browser notebook | A JupyterLab cell prints `Hello from a notebook!`. |
| VS Code notebook | An `.ipynb` code cell runs using the selected Python kernel. |

## Common issues

### Python was installed, but VS Code cannot see it

Have the learner fully restart VS Code, then run **Python: Select Interpreter**.
The selected interpreter in the status bar should agree with the version shown
by `py -3 --version` on Windows or `python3 --version` on macOS/Linux.

### `pip` or Jupyter goes to the wrong Python

Avoid bare `pip install ...`. Ask the learner to run the platform-specific
`py -3 -m pip ...` or `python3 -m pip ...` command from the student guide.
Then select that same interpreter as the VS Code notebook kernel.

### A notebook cannot find a kernel

Confirm that the Microsoft Jupyter extension is installed, reopen the
notebook, and choose the intended kernel. If JupyterLab was installed for a
different interpreter, install it again using the full `-m pip` command for
the selected interpreter.

## Instructor completion check

Before moving into Python syntax, ask students to keep their workspace folder
open and show either their terminal output or their running notebook cell.
Students who are blocked should work from a partner's machine while the setup
issue is resolved after the walkthrough.

## Official references

- [Python downloads](https://www.python.org/downloads/)
- [VS Code Python setup](https://code.visualstudio.com/docs/languages/python)
- [Project Jupyter installation](https://jupyter.org/install)
