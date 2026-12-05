from s import *
CT = 'Git and GitHub'
save('04-git', [
V('git-and-github', CT, 'why-version-control', 'Repositories, commits and the staging area', [
 T('Repositories, commits and the staging area', 'How Git records history', "In DevOps, everything goes into Git: application code, pipelines, Dockerfiles, Terraform and documentation. In this video, you'll learn how Git records history and the everyday add and commit cycle."),
 B('Three places your changes live', [
   ('Working tree: files on disk', 'First, the working tree: your files as they are on disk right now.'),
   ('Staging area: what goes in next', 'Second, the staging area: the changes you have chosen, with git add, to go into the next commit.'),
   ('Repository: saved history', 'Third, the repository: every commit you have saved, with its author, time and message.'),
 ]),
 C('The everyday cycle', 'bash', '''
git init
echo "# My App" > README.md
git status                 # README.md is untracked
git add README.md          # stage it
git commit -m "Add README" # save a snapshot
git log --oneline''', "Initialise a repository, create a file, and check git status. Then stage it with git add, save it with git commit, and view history with git log. Git status is the command you'll run most. Read it every time."),
 B('Good commits', [
   ('One logical change per commit', 'Keep each commit to one logical change, so it is easy to review and to undo.'),
   ('Imperative messages', 'Write messages like add health check endpoint, not fixed stuff.'),
   ('.gitignore for secrets and build files', 'And use a git ignore file so secrets, logs and generated files are never committed.'),
 ]),
 C('Undoing safely', 'bash', '''
git restore file.txt            # discard unstaged edits
git restore --staged file.txt   # unstage, keep edits
git revert <commit>             # undo a pushed commit safely''', "Git restore throws away unstaged edits, and with dash dash staged it unstages a file. To undo something that's already pushed, use git revert, which adds a new commit that reverses the old one without rewriting shared history."),
 R(['Working tree → staging → history', 'git status, add, commit, log', 'revert, not reset, for shared history'], "To recap: changes move from the working tree, through staging, into history. Keep commits small, and use revert to undo shared work."),
]),
V('git-and-github', CT, 'branches-and-merging', 'Branches, merging and conflicts', [
 T('Branches, merging and conflicts', 'Work in parallel, then bring it together', "Branches let you work on a feature without disturbing the main code. In this video, you'll create branches, merge them, and calmly resolve a conflict."),
 C('Branches are cheap', 'bash', '''
git switch -c feature/login   # create and switch
# edit, add, commit...
git switch main
git merge feature/login
git branch -d feature/login''', "A branch is just a label pointing at a commit, so creating one is instant. Switch dash C creates a branch and moves to it. When the work is done, switch back to main, merge, and delete the branch."),
 B('Two kinds of merge', [
   ('Fast-forward', "If main hasn't changed since you branched, Git simply moves main forward. That's a fast forward."),
   ('Merge commit', 'If both branches have new commits, Git creates a merge commit with two parents.'),
   ('Small, frequent merges = small conflicts', 'Merging small changes often keeps conflicts rare and easy.'),
 ]),
 C('Resolving a conflict', 'text', '''
<<<<<<< HEAD
replicas: 2
=======
replicas: 3
>>>>>>> feature/scale''', "When both branches change the same line, Git stops and marks the conflict. Edit the file to the correct final content, delete the markers, then git add and git commit to finish. Conflicts are normal, not a disaster."),
 B('Branching strategies', [
   ('Trunk-based: short branches, merge often', 'Trunk based development uses short lived branches that merge into main within a day or two.'),
   ('GitHub flow: branch, PR, merge, deploy', 'GitHub flow is branch, pull request, review, merge and deploy.'),
   ('Always protect main', 'Whatever you choose, protect main: require pull requests and passing checks before merging.'),
 ]),
 R(['git switch -c to branch', 'Fast-forward vs merge commit', 'Edit, add, commit to resolve conflicts'], "To recap: branch freely, merge often, and resolve conflicts by editing, staging and committing."),
]),
V('git-and-github', CT, 'remotes-and-pull-requests', 'Remotes, pull requests and code review', [
 T('Remotes, pull requests and code review', 'Working as a team on GitHub', "GitHub is where teams share repositories, review each other's work and run automation. In this video, you'll connect to GitHub, push, and use pull requests."),
 C('Connecting to GitHub', 'bash', '''
git remote add origin git@github.com:you/my-app.git
git push -u origin main
git pull     # fetch + merge
git fetch    # download only''', "Add a remote called origin, then push. Dash U remembers the branch for next time. Pull downloads and merges other people's work, while fetch only downloads. If a push is rejected, pull first, resolve any conflicts, and push again."),
 B('The pull request workflow', [
   ('Push a branch and open a PR', 'Push your branch and open a pull request into main, describing what changed and why.'),
   ('CI runs automatically', 'Continuous integration runs on the pull request and reports a pass or fail.'),
   ('Review, approve, merge, delete', 'A teammate reviews and approves, you merge, and you delete the branch.'),
 ]),
 B('Reviewing well', [
   ('Keep pull requests small', 'Small pull requests get real reviews. Huge ones get rubber stamped.'),
   ('Focus on behaviour and risk', "Comment on behaviour and risk, not on style a linter could catch."),
   ('Ask questions', 'Ask questions like, what happens if this list is empty?'),
 ]),
 B('Never commit secrets', [
   ('Use SSH keys or tokens, not passwords', 'Authenticate with S S H keys or a token. GitHub does not accept account passwords for Git.'),
   ('A leaked secret must be rotated', 'If you push a secret, assume it is compromised. Revoke and rotate it immediately. Deleting it later does not remove it from history.'),
   ('Protect main with rules', 'And protect main, so only reviewed, tested changes land.'),
 ]),
 R(['origin, push, pull, fetch', 'Branch → PR → CI → review → merge', 'Rotate leaked secrets immediately'], "To recap: share work through remotes, merge through reviewed pull requests, and treat any leaked secret as compromised."),
]),
V('git-and-github', CT, 'github-features', 'Issues, README and your portfolio', [
 T('Issues, README and your portfolio', 'Use GitHub like a professional', "Hiring managers often look at your GitHub before an interview. In this video, you'll learn how to use issues and how to make projects easy to understand."),
 B('Issues and boards', [
   ('Track work as issues', 'Track bugs and tasks as issues.'),
   ('"Fixes #12" closes issues', 'Write fixes hash twelve in a pull request description, and the issue closes automatically when it merges.'),
   ('Projects give you a board', 'GitHub Projects adds a to do, in progress and done board on top.'),
 ]),
 B('A README recruiters read', [
   ('What it is, in one or two sentences', 'Start with what the project is, in one or two sentences.'),
   ('Architecture diagram and tech stack', 'Add an architecture diagram and the tech stack. Mermaid diagrams render directly on GitHub.'),
   ('How to run it, and what you learned', 'Then exact steps to run it, how the pipeline works, and what you learned. That last part is where you stand out.'),
 ]),
 B('Your profile', [
   ('Pin your best four to six projects', 'Pin your best four to six repositories.'),
   ('Add a profile README', 'Create a profile README, a repository named exactly like your username.'),
   ('Finished beats many', 'A few finished projects with good READMEs beat many half finished ones.'),
 ]),
 R(['Issues + PRs link work together', 'README: what, how, architecture, lessons', 'Fewer, finished projects'], "To recap: track work in issues, write READMEs for busy readers, and curate your profile. In the CI CD course, you'll add GitHub Actions workflows that make these projects look truly professional."),
]),
])
