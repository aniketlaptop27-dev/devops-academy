from s import *
CT = 'Python & Bash Automation'
save('05-automation', [
V('python-and-bash-automation', CT, 'first-scripts', 'Your first Bash scripts', [
 T('Your first Bash scripts', 'Variables, arguments, conditions and loops', "A script is just a file of commands. In this video, you'll write your first Bash scripts and learn the habits that make them safe."),
 C('Start every script like this', 'bash', '''
#!/usr/bin/env bash
set -euo pipefail

ENV="${1:-staging}"
echo "Deploying to $ENV"''', "The first line, the shebang, picks the interpreter. Set dash E U O pipe fail stops the script on errors, undefined variables and failed pipelines. Dollar one is the first argument, and here it defaults to staging."),
 B('Quote your variables', [
   ('Write "$FILE", not $FILE', 'Always put variables in double quotes.'),
   ('Unquoted variables split on spaces', 'Unquoted variables break on spaces and wildcards.'),
   ('An empty variable can delete the wrong thing', 'And an empty, unquoted variable can turn a delete command into something dangerous.'),
 ]),
 C('Conditions and loops', 'bash', '''
if [[ -f /etc/nginx/nginx.conf ]]; then
  echo "nginx is configured"
fi

for host in web1 web2 web3; do
  echo "Checking $host"
done''', "Use double square brackets for tests. Dash F checks for a file, and dash D for a directory. For loops repeat commands over a list of items."),
 B('Exit codes', [
   ('0 means success', 'Every command returns an exit code. Zero means success.'),
   ('Anything else means failure', 'Anything else means failure. Dollar question mark shows the last one.'),
   ('exit 1 so other tools notice', 'Make your scripts exit with one on failure, so pipelines and cron can react.'),
 ]),
 R(['#!/usr/bin/env bash + set -euo pipefail', 'Quote every variable', 'Exit 0 for success, non-zero for failure'], "To recap: start safely, quote everything, and return meaningful exit codes. Next, we'll build something practical."),
]),
V('python-and-bash-automation', CT, 'practical-bash', 'Practical automation with Bash', [
 T('Practical automation with Bash', 'A disk alert, functions and cron', "Let's build a real tool: a disk usage check that logs results and fails loudly, then schedule it with cron."),
 C('A disk usage alert', 'bash', '''
#!/usr/bin/env bash
set -euo pipefail
THRESHOLD="${THRESHOLD:-80}"
usage=$(df --output=pcent / | tail -1 | tr -dc '0-9')
if (( usage >= THRESHOLD )); then
  echo "WARNING: disk at ${usage}%" >&2
  exit 1
fi
echo "OK: disk at ${usage}%"''', "D F prints the used percentage, tail drops the header, and T R keeps only the digits. Double parentheses compare numbers. Warnings go to standard error, and the script exits with one, so anything calling it knows something is wrong."),
 B('Functions', [
   ('Name reusable blocks', 'Functions give names to reusable blocks of commands.'),
   ('Use local variables', 'Use the local keyword so variables stay inside the function.'),
   ("A function's result is its exit code", "A function's success or failure is the exit code of its last command, so you can use it directly in an if statement."),
 ]),
 C('Scheduling with cron', 'text', '''
# crontab -e
# m   h  dom mon dow  command
*/5   *  *   *   *    /opt/scripts/disk-check.sh >> /var/log/disk.log 2>&1
0     2  *   *   *    /opt/scripts/backup.sh''', "Cron runs commands on a schedule. Five stars stand for minute, hour, day, month and weekday. Star slash five means every five minutes. Always use full paths, and send errors to the same log with two greater than ampersand one."),
 B('Quality habits', [
   ('Run ShellCheck on every script', 'Run ShellCheck. It catches quoting bugs and much more.'),
   ('Make scripts idempotent', 'Make scripts safe to run twice, for example with make directory dash P.'),
   ('Switch to Python past ~100 lines', 'When a script grows past about a hundred lines, or needs JSON and APIs, switch to Python.'),
 ]),
 R(['Real checks exit non-zero', 'Functions with local variables', 'cron with absolute paths'], "To recap: small scripts with clear exit codes, scheduled by cron, are the start of real automation."),
]),
V('python-and-bash-automation', CT, 'python-basics-for-devops', 'Python essentials for DevOps', [
 T('Python essentials for DevOps', 'When Bash is not enough', "Bash is great for gluing commands together. Python is better when you need data structures, JSON, APIs, proper error handling or tests. Let's cover the essentials."),
 C('Project setup', 'bash', '''
python3 -m venv .venv
source .venv/bin/activate
pip install requests pyyaml
pip freeze > requirements.txt''', "Create a virtual environment for each project, so its packages stay separate. Activate it, install packages, and save them to requirements dot T X T. Add the dot venv folder to git ignore."),
 C('Core types', 'python', '''
hosts = ["web1", "web2", "web3"]          # list
config = {"name": "web", "port": 8080}    # dict

for host in hosts:
    print(f"Checking {host} on port {config['port']}")''', "Lists hold ordered items, and dictionaries hold key value pairs, the same shape as JSON and {YAML|yammel}. F strings make it easy to build messages from variables."),
 C('Files, JSON and YAML', 'python', '''
import json, yaml
from pathlib import Path

data = json.loads(Path("inventory.json").read_text())
compose = yaml.safe_load(Path("compose.yaml").read_text())''', "Python reads JSON and {YAML|yammel} in one line each. Always use safe load for {YAML|yammel}, never plain load, because untrusted files could run code."),
 B('Running commands safely', [
   ('subprocess.run with a list', 'To run commands, use subprocess run with a list of arguments.'),
   ('Never shell=True with user input', 'Never build a shell string from user input. That is a command injection bug.'),
   ('check=True raises on failure', 'Check equals true raises an error if the command fails, so problems are not silently ignored.'),
 ]),
 R(['One virtual environment per project', 'Lists and dicts = JSON/YAML shapes', 'safe_load and subprocess lists'], "To recap: isolate dependencies, use lists and dictionaries, load data safely, and run commands without a shell."),
]),
V('python-and-bash-automation', CT, 'apis-and-tools', 'Calling APIs and building small tools', [
 T('Calling APIs and building small tools', 'HTTP requests, secrets and command-line arguments', "In this video, you'll build a small, professional command line tool in Python that checks URLs, uses secrets safely, and returns proper exit codes."),
 C('A health checker', 'python', '''
def check(url, timeout):
    try:
        r = requests.get(url, timeout=timeout)
        return r.status_code == 200
    except requests.RequestException as err:
        print(f"ERR {url}: {err}", file=sys.stderr)
        return False''', "The check function requests a URL with a timeout, returns true only for status two hundred, and prints errors to standard error. Always set a timeout. Without one, a hung server hangs your script forever."),
 B('A real command-line interface', [
   ('argparse gives you --help for free', 'Use arg parse for arguments. It generates help text automatically.'),
   ('Results to stdout, errors to stderr', 'Print results to standard output and errors to standard error.'),
   ('Exit 1 if anything failed', 'Return exit code one if any check failed, so cron or CI can react.'),
 ]),
 C('Secrets from the environment', 'python', '''
token = os.environ.get("GITHUB_TOKEN")
if not token:
    sys.exit("Set GITHUB_TOKEN first")
headers = {"Authorization": f"Bearer {token}"}''', "Read tokens from environment variables, never from the source code. In CI, they come from encrypted secrets. Locally, use an environment variable or a dot E N V file that is in git ignore."),
 B('From script to tool', [
   ('Add tests with pytest', 'Add a few tests with pytest and run them in CI.'),
   ('Document usage in a README', 'Document how to use it.'),
   ('Containerise it if a pipeline needs it', 'And package it in a container if it needs to run in a pipeline or on Kubernetes.'),
 ]),
 R(['Always set timeouts', 'argparse, stdout/stderr, exit codes', 'Secrets from the environment'], "To recap: timeouts, a proper command line interface, clear exit codes, and secrets from the environment turn a script into a tool your team can trust."),
]),
])
