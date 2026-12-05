from s import *
CT = 'DevOps Fundamentals'
save('01-devops-fundamentals', [
V('devops-fundamentals', CT, 'why-devops-exists', 'Why DevOps exists', [
 T('Why DevOps exists', 'From throwing code over the wall to shared ownership', "Welcome to DevOps Academy. In this first video, we'll look at why DevOps exists, what problem it solves, and how we measure whether a team is actually good at delivering software."),
 B('The old way: two teams, one wall', [
   ('Developers are rewarded for change', 'Traditionally, developers wrote new features, and they were rewarded for shipping change.'),
   ('Operations are rewarded for stability', 'A separate operations team ran the servers, and they were rewarded for keeping things stable. So the two teams wanted opposite things.'),
   ('Releases were rare, manual and stressful', 'Code was thrown over the wall, installed by hand, often late at night. Releases happened a few times a year, and every one felt risky.'),
 ], "For a long time, most companies split software work between two groups."),
 B('What DevOps changes', [
   ('Culture: one team owns build and run', 'First, culture. The people who build the software share responsibility for running it, and failures are studied without blame.'),
   ('Practices: small, frequent changes', 'Second, practices. Teams ship small changes often, with automated tests and continuous integration.'),
   ('Tools: automation everywhere', 'Third, tools. Pipelines, containers, infrastructure as code, and monitoring make those practices cheap and repeatable.'),
 ], "DevOps is not a job title or a single tool. It combines three things."),
 B('Why small changes are safer', [
   ('Fewer changes, easier to find the bug', 'If a release contains one change and something breaks, you know exactly what caused it.'),
   ('Rollback becomes routine', 'Rolling back a small change is quick and boring, which is exactly what you want.'),
   ('Feedback in minutes, not months', 'And you learn whether a change worked within minutes, while it is still fresh in your mind.'),
 ], "It sounds backwards, but deploying more often actually reduces risk."),
 B('Measuring it: the DORA metrics', [
   ('Deployment frequency', 'How often you release to production.'),
   ('Lead time for changes', 'How long a commit takes to reach production.'),
   ('Change failure rate', 'What share of deployments cause a problem.'),
   ('Time to restore service', 'And how quickly you recover when something fails. High performers deploy more often and fail less. Speed and stability go together.'),
 ], "Research by the DORA team found four measures that separate high-performing teams."),
 R(['DevOps = culture + practices + tools', 'Small, frequent changes reduce risk', 'Track the four DORA metrics'], "To recap: DevOps joins building and running software into one responsibility. Small, frequent, automated changes are safer, and the DORA metrics tell you how well you're doing. Next, we'll walk through the DevOps lifecycle."),
]),
V('devops-fundamentals', CT, 'devops-lifecycle', 'The DevOps lifecycle', [
 T('The DevOps lifecycle', 'Plan, code, build, test, release, deploy, operate, monitor', "In this video, we'll walk around the DevOps lifecycle, the loop every change goes through, and see where automation fits."),
 B('An infinity loop', [
   ('Plan → Code → Build → Test', 'Work is planned in small pieces, written on a branch in Git, built into an artifact, and tested automatically.'),
   ('Release → Deploy', 'A tested artifact gets a version number and is deployed, first to staging and then to production.'),
   ('Operate → Monitor → back to Plan', 'Then we keep it running and watch it. What we learn from monitoring feeds the next plan, so the loop never ends.'),
 ], "The lifecycle is usually drawn as an infinity symbol."),
 B('CI, delivery and deployment', [
   ('Continuous integration', 'Continuous integration means every push is built and tested automatically, so problems show up in minutes.'),
   ('Continuous delivery', 'Continuous delivery means every passing build is ready to release, usually with one approval click.'),
   ('Continuous deployment', 'Continuous deployment goes one step further: every passing build goes to production automatically.'),
 ], "You'll hear three closely related terms."),
 C('A pipeline in one picture', 'text', '''
git push ──► CI: build + test + scan ──► artifact (image:v1.4.2)
                                              │
                  CD: deploy to staging ──► deploy to production''', "Here's the shape of a typical pipeline. A push triggers continuous integration, which produces one artifact. That same artifact is deployed to staging and then to production. Building once and deploying many times means what you tested is exactly what you release."),
 B('A worked example', [
   ('Fix a typo on a branch and push', 'A developer fixes a typo on the checkout page and pushes a branch.'),
   ('CI runs 400 tests in six minutes', 'Continuous integration builds the app and runs all the tests in about six minutes.'),
   ('Review, merge, deploy, watch dashboards', 'A teammate approves, the pipeline deploys to staging and production, and dashboards confirm error rates stay flat. About thirty minutes from idea to users.'),
 ]),
 R(['Eight stages in a never-ending loop', 'CI → continuous delivery → continuous deployment', 'Build once, deploy many'], "To recap: changes flow through eight stages in a loop, pipelines automate most of it, and the same artifact moves from staging to production. Next, we'll map out the tools."),
]),
V('devops-fundamentals', CT, 'tools-map', 'A map of DevOps tools', [
 T('A map of DevOps tools', 'Learn the jobs first, then the tools', "There are hundreds of DevOps tools. The trick is to learn the job each category does. Once you know one tool in a category, the next one is easy."),
 B('The core categories', [
   ('Linux, Git, Bash and Python', 'Everything runs on Linux. Git tracks every change, and Bash and Python automate small tasks.'),
   ('GitHub Actions for CI/CD', 'Pipelines build, test and deploy. We use GitHub Actions; GitLab CI and Jenkins do the same job.'),
   ('Docker and Kubernetes', 'Docker packages apps into containers, and Kubernetes runs those containers at scale.'),
 ]),
 B('Infrastructure and operations', [
   ('Terraform: infrastructure as code', 'Terraform creates cloud resources like networks and servers from code.'),
   ('Ansible: configuration management', 'Ansible configures the software on those servers, consistently.'),
   ('AWS, Prometheus and Grafana', 'AWS is where we rent infrastructure, and Prometheus with Grafana show us what our systems are doing.'),
 ]),
 B('How they fit together', [
   ('Commit → pipeline → image in a registry', 'A commit triggers a pipeline that produces a container image in a registry.'),
   ('Terraform builds the cloud and cluster', 'Terraform has already created the network and the Kubernetes cluster.'),
   ('Kubernetes runs it, Prometheus watches it', 'Kubernetes runs the image, and Prometheus and Grafana watch it in production.'),
 ]),
 B('Skills that outlast tools', [
   ('Linux and networking fundamentals', 'Tools change every few years, but Linux and networking explain most problems.'),
   ('Reading errors carefully', 'The answer is usually in the log, if you read it slowly.'),
   ('If you do it twice, script it', 'And an automation mindset: if you do something twice, script it, and if you script it, put it in Git.'),
 ]),
 R(['Learn categories, not brand names', 'Commit → CI → image → cluster → monitoring', 'Fundamentals beat tools'], "To recap: learn what each category does, see how they connect from commit to monitoring, and invest in fundamentals. This academy follows exactly that path."),
]),
V('devops-fundamentals', CT, 'setting-up-your-lab', 'Setting up your practice environment', [
 T('Setting up your practice environment', 'A safe Linux terminal on any computer', "Before the hands-on work, let's set up a safe place to practise. You can start in the built-in Playground with nothing installed, but labs and projects need a real terminal."),
 B('Pick your option', [
   ('Windows: WSL, the recommended route', 'On Windows, use the Windows Subsystem for Linux. It runs real Ubuntu alongside Windows.'),
   ('macOS: Terminal plus Homebrew', 'On a Mac, the built-in Terminal works for most commands, and Homebrew installs tools.'),
   ('Linux: you are ready', 'On Linux, you already have everything you need.'),
 ]),
 C('Installing WSL on Windows', 'powershell', '''
# PowerShell, run as Administrator
wsl --install

# after restarting, open "Ubuntu" from the Start menu''', "Open PowerShell as Administrator and run w s l dash dash install. Restart when asked, then open Ubuntu from the Start menu and create a Linux username and password."),
 C('Your first commands', 'bash', '''
whoami      # which user you are
pwd         # where you are
ls          # what is in this folder
uname -a    # which kernel is running''', "Try these four commands. Who am I shows your user, P W D shows where you are, L S lists files, and you name dash A shows the kernel. If they work, you're ready."),
 B('Safety rules for practice', [
   ('Practise in WSL, a VM or a throwaway account', "Never practise on a work server. Use WSL, a virtual machine, or a separate cloud account."),
   ('Read commands before running them', 'Read every command first, especially anything with {sudo|sue doo} or rm dash r f.'),
   ('Set a billing alarm and never share keys', 'In the cloud, set a billing alarm before creating anything, and never paste passwords or access keys anywhere public.'),
 ]),
 R(['WSL on Windows, Terminal on macOS', 'Verify with whoami, pwd, ls, uname -a', 'Practise safely and clean up'], "To recap: get a Linux terminal, check it with four simple commands, and follow the safety rules. In the Linux course, you'll learn what those commands really do."),
]),
])
