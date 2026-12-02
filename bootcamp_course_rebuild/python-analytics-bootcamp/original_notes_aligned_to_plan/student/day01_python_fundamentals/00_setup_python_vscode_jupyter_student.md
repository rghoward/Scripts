# Setup: Python, VS Code, and Jupyter Notebooks

Complete this guide before the first lesson. You will install four separate
pieces:

| Tool | What it does |
| --- | --- |
| Python interpreter | Runs Python programs. |
| VS Code | The editor where you write and organize files. |
| Python extension | Gives VS Code Python-aware features and runs code with a selected interpreter. |
| JupyterLab and the Jupyter extension | Let you create and run notebook (`.ipynb`) files. |

VS Code does **not** include Python. Installing the Python extension also does
**not** install Python.

## 1. Install Python

1. Go to [python.org/downloads](https://www.python.org/downloads/).
2. Download a current Python 3 installer for your operating system.
3. Run the installer and accept its standard installation options.
4. Close and reopen any Terminal, Command Prompt, or VS Code window that was
   already open.

### Verify Python

Open a terminal:

- **Windows:** Open Command Prompt or PowerShell.
- **macOS:** Open Terminal.
- **Linux:** Open your usual terminal application.

Run the command for your operating system:

```text
# Windows
py -3 --version

# macOS or Linux
python3 --version
```

Check: write the version shown here: `________________________`

If the command is not found, restart the terminal first. If it is still not
found, rerun the Python installer and ask your instructor for help before
continuing.

## 2. Install Visual Studio Code

1. Download VS Code from [code.visualstudio.com](https://code.visualstudio.com/).
2. Install it using the default options.
3. Open VS Code.
4. Choose **File > Open Folder** and make or select a folder named
   `python-analytics-bootcamp`.

Opening a folder, rather than only an individual file, keeps your code and
data together in one workspace.

### Install the Python extension

1. In VS Code, select the **Extensions** icon in the left sidebar.
2. Search for **Python**.
3. Install **Python** from **Microsoft**.
4. Open the Command Palette:
   - macOS: `Cmd+Shift+P`
   - Windows/Linux: `Ctrl+Shift+P`
5. Run **Python: Select Interpreter**.
6. Choose the Python 3 version you installed in Step 1.

Check: the selected Python version should appear in VS Code's status bar.

## 3. Run your first Python script

1. In your workspace folder, create a file named `hello.py`.
2. Add this code:

```python
print("Hello, Python!")
```

3. Save the file.
4. Select the **Run Python File in Terminal** play button in the upper-right
   corner of the editor.

Expected output:

```text
Hello, Python!
```

Check: did your terminal show the expected output? `Yes / Not yet`

## 4. Install JupyterLab

In the VS Code terminal, run one command that matches your operating system:

```text
# Windows
py -3 -m pip install jupyterlab

# macOS or Linux
python3 -m pip install jupyterlab
```

The `-m pip` form makes sure that `pip` installs JupyterLab for the same
Python interpreter you just verified.

When installation finishes, verify it:

```text
# Windows
py -3 -m jupyter lab

# macOS or Linux
python3 -m jupyter lab
```

JupyterLab should open in a browser tab. Create a **Notebook** using the
Python 3 kernel, then run this in its first code cell:

```python
print("Hello from a notebook!")
```

Use **File > Shut Down** in JupyterLab when you finish, then return to the
terminal and press `Ctrl+C` to stop the Jupyter server.

## 5. Use notebooks inside VS Code

1. Return to VS Code's Extensions view.
2. Search for and install **Jupyter** from **Microsoft**.
3. Create a file named `first_notebook.ipynb`.
4. When VS Code asks for a kernel, choose the same Python interpreter selected
   earlier.
5. Add a code cell and run:

```python
print("Hello from VS Code!")
```

Check: write the interpreter/kernel you selected:

`____________________________________________________________`

## Troubleshooting

| Problem | Try this first |
| --- | --- |
| `python` or `py` is not found | Close and reopen the terminal; then verify the Python installation again. |
| VS Code cannot find Python | Run **Python: Select Interpreter** and choose the installed Python 3 version. Restart VS Code if it was open during Python installation. |
| `pip` installs but Jupyter will not start | Use the full `py -3 -m pip` or `python3 -m pip` command, then rerun the matching `-m jupyter lab` command. |
| A notebook has no available kernel | Install the Microsoft Jupyter extension, select the intended interpreter, and reopen the notebook. |

## Setup check

Before class, confirm all four items:

- [ ] I can run the Python version command.
- [ ] VS Code has the Microsoft Python extension.
- [ ] `hello.py` runs in VS Code.
- [ ] I can run a code cell in a Jupyter notebook.
