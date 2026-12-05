from s import *
CT = 'Linux Fundamentals'
save('02-linux', [
V('linux-fundamentals', CT, 'the-shell', 'The shell and your first commands', [
 T('The shell and your first commands', 'Reading the prompt, command structure and getting help', "Almost every server, container and pipeline runner you'll touch runs Linux. In this video, you'll learn to read the shell prompt, understand how commands are built, and find help without leaving the terminal."),
 C('Reading the prompt', 'text', '''
student@devops-lab:~$
   │        │      │ └─ $ normal user   (# means root)
   │        │      └─── current directory (~ = home)
   │        └────────── hostname
   └─────────────────── user''', "The prompt tells you who you are, which machine you're on, and where you are. The tilde means your home folder. A dollar sign means a normal user, and a hash sign means root, the all-powerful administrator."),
 C('The shape of a command', 'bash', '''
ls -la /etc        # command, flags, argument
ls --all           # long flag
man ls             # the manual (q to quit)
ls --help          # quick summary''', "Commands follow one shape: the command, then flags that change its behaviour, then arguments it acts on. L S dash L A lists the E T C folder in long format, including hidden files. When you forget a flag, the man page or dash dash help will tell you."),
 B('Ten commands to start with', [
   ('pwd, ls, cd', 'P W D prints where you are, L S lists files, and C D changes directory. C D dot dot goes up one level.'),
   ('mkdir -p, touch, echo, cat', 'Make directory with dash P creates nested folders, touch creates an empty file, echo prints text, and cat prints a file.'),
   ('whoami, history, clear', 'Who am I shows your user, history shows past commands, and clear tidies the screen.'),
 ]),
 B('Shortcuts that save hours', [
   ('Tab completes names', 'Press tab to complete file and command names. Press it twice to see the options.'),
   ('Up arrow and Ctrl+R', 'The up arrow repeats earlier commands, and control R searches your history.'),
   ('Ctrl+C stops a command', 'Control C stops whatever is running, which is the first thing to try when something hangs.'),
 ]),
 R(['user@host:directory$ tells you where you are', 'command -flags arguments', 'Use man, --help and Tab'], "To recap: read the prompt, remember the command shape, and use the built-in help. Now try the Navigate the filesystem exercise in the Playground."),
]),
V('linux-fundamentals', CT, 'filesystem', 'The Linux filesystem', [
 T('The Linux filesystem', 'One tree, starting at slash', "Windows has drive letters. Linux has a single tree that starts at slash, called root. In this video, you'll learn where things live and how to find, copy and write files."),
 B('Where things live', [
   ('/etc holds configuration', 'Slash E T C holds configuration, like the web server and S S H settings.'),
   ('/var/log holds logs', 'Slash var slash log holds log files. It is your first stop when something breaks.'),
   ('/home and /tmp', 'Slash home holds personal folders, and slash temp holds temporary files that disappear on reboot.'),
 ]),
 B('Absolute and relative paths', [
   ('Absolute: starts at /', 'An absolute path starts at slash and works from anywhere, for example slash home slash student slash app.'),
   ('Relative: starts where you are', 'A relative path starts from your current directory, like app slash config.'),
   ('. is here, .. is the parent', 'A single dot means this directory, and two dots mean the parent directory.'),
 ]),
 C('Looking and finding', 'bash', '''
cat /etc/os-release         # which Linux is this?
tail -f /var/log/syslog     # follow a log live
find /etc -name "*.conf"    # find files by name
grep -i error app.log | wc -l   # count error lines''', "Cat prints a file, tail dash F follows a log as new lines arrive, find searches by name, and grep filters lines. The pipe sends one command's output into the next, so here we count how many lines mention an error."),
 C('Writing, copying and deleting', 'bash', '''
echo "hello" > file.txt     # create or overwrite
echo "world" >> file.txt    # append
cp config.yml config.yml.bak
mv old.txt new.txt
rm -r old-folder            # no recycle bin!''', "One arrow overwrites a file and two arrows append. Copy, move and remove work as you'd expect, but remember: Linux has no recycle bin, so double check every path before you delete."),
 R(['One tree from /', 'Config in /etc, logs in /var/log', 'Pipes combine small tools'], "To recap: everything hangs off slash, configuration and logs have predictable homes, and pipes let small tools work together."),
]),
V('linux-fundamentals', CT, 'permissions-and-users', 'Permissions, users and sudo', [
 T('Permissions, users and sudo', 'Read rwx and fix "Permission denied" the right way', "Many problems that work locally but fail on a server come down to permissions. In this video, you'll learn to read them, change them, and use administrator rights safely."),
 C('Reading ls -l', 'text', '''
-rwxr-xr--  1 deploy devs  2048  deploy.sh
 └┬┘└┬┘└┬┘     owner  group
 owner group others''', "Each file has three sets of permissions: for the owner, the group, and everyone else. R means read, W means write, and X means execute. Here the owner can do everything, the group can read and run, and others can only read."),
 B('Permissions as numbers', [
   ('r = 4, w = 2, x = 1', 'Each permission has a number. Read is four, write is two, and execute is one. You add them up for each set.'),
   ('755 for scripts and folders', 'Seven five five means the owner has everything, and others can read and execute. It suits scripts and folders.'),
   ('644 for files, 600 for private keys', 'Six four four suits normal files, and six zero zero keeps private keys readable by you alone.'),
 ]),
 C('Fixing Permission denied', 'bash', '''
./deploy.sh          # Permission denied
chmod +x deploy.sh   # add execute permission
./deploy.sh          # works
sudo chown www-data /var/www/site''', "The classic error: you try to run a script and get permission denied. Add the execute bit with {chmod|change mode} plus X, and it runs. Use {chown|change own}, with {sudo|sue doo}, to change who owns a file."),
 B('Users, root and sudo', [
   ('Work as a normal user', 'Log in as a normal user for everyday work.'),
   ('sudo for the one command that needs it', 'Use {sudo|sue doo} only for the single command that needs administrator rights.'),
   ('Never "fix" things with chmod 777', 'And never fix a problem with seven seven seven. It lets anyone change the file. Find out which user needs access, and grant exactly that.'),
 ]),
 R(['Owner, group, others × read, write, execute', '755, 644 and 600', 'Least privilege, always'], "To recap: read permissions in three sets, use the common numbers, and grant only the access that's needed."),
]),
V('linux-fundamentals', CT, 'processes-and-services', 'Processes, services and packages', [
 T('Processes, services and packages', 'What is running, how to control it, and how to install software', "When a website goes down, your first questions are: is the service running, what do the logs say, and is the machine out of resources? This video gives you the commands to answer all three."),
 C('Processes', 'bash', '''
ps aux | grep nginx    # find a process
top                    # live view (q to quit)
kill 1234              # ask it to stop
kill -9 1234           # force it, last resort''', "P S A U X lists every process, and top shows them live. Each process has an I D. Kill asks a process to stop politely, and kill dash nine forces it. Use the forced version only as a last resort."),
 C('Services with systemd', 'bash', '''
systemctl status nginx
sudo systemctl restart nginx
sudo systemctl enable nginx      # start on boot
journalctl -u nginx -n 50        # recent logs''', "Long-running programs are managed as services. System control status tells you whether it is active and shows recent log lines. Restart applies new configuration, enable starts it on boot, and journal control shows its logs."),
 C('Packages and resources', 'bash', '''
sudo apt update && sudo apt install -y nginx
df -h     # disk space
free -h   # memory
uptime    # load average''', "On Ubuntu, apt installs software. Then check resources: D F dash H for disk space, free dash H for memory, and uptime for load. Full disks are one of the most common causes of outages."),
 B('A troubleshooting routine', [
   ('Service status', 'First, is the service running?'),
   ('Logs', 'Second, what do its logs say?'),
   ('Disk and memory', 'Third, is the machine out of disk or memory?'),
   ('Ports and a local curl', 'Finally, is anything listening on the port, and does it answer locally? That order solves most problems.'),
 ]),
 R(['ps, top, kill', 'systemctl and journalctl', 'status → logs → resources → network'], "To recap: find processes, manage services with system control, install with apt, and follow the same troubleshooting order every time."),
]),
V('linux-fundamentals', CT, 'ssh', 'SSH and remote servers', [
 T('SSH and remote servers', 'Log in securely with keys and copy files', "S S H, the secure shell, is how you log in to almost every server. In this video, you'll connect with keys instead of passwords, copy files, and avoid the most common errors."),
 C('Keys instead of passwords', 'bash', '''
ssh-keygen -t ed25519 -C "you@example.com"
ssh-copy-id student@203.0.113.10
ssh student@203.0.113.10''', "Generate a key pair once. You get a private key, which you never share, and a public key, which goes on servers. S S H copy I D installs the public key, and from then on you log in without a password."),
 B('Protect your keys', [
   ('Private key stays private', 'Your private key never leaves your machine and never goes into Git.'),
   ('chmod 600 on the private key', 'Its permissions must be six zero zero, or S S H refuses to use it.'),
   ('The public key is safe to share', 'The public key is safe to share. You can also add it to GitHub to push code over S S H.'),
 ]),
 C('Copying files and a config shortcut', 'text', '''
scp app.tar.gz lab:/tmp/
rsync -avz ./site/ lab:/var/www/site/

# ~/.ssh/config
Host lab
  HostName 203.0.113.10
  User ubuntu''', "S C P copies files, and R sync efficiently syncs whole folders. Add a host entry to your S S H config file, and you can simply type S S H lab."),
 B('Common errors', [
   ('Permission denied (publickey)', 'Permission denied, public key, usually means the wrong user, the wrong key, or the key is missing on the server.'),
   ('Connection timed out', 'A timeout usually means a firewall or cloud security group is blocking port twenty two.'),
   ('Host identification has changed', "And a changed host key means the server was rebuilt, or something is wrong. Verify before you trust it."),
 ]),
 R(['Keys, not passwords', 'chmod 600 private keys', 'scp, rsync and ~/.ssh/config'], "To recap: use key pairs, protect the private key, and use S C P, R sync and the config file to work quickly. Before disabling password logins on a server, always test key login in a second terminal."),
]),
])
