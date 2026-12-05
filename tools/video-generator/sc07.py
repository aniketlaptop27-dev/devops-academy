from s import *
CT = 'CI/CD'
save('07-cicd', [
V('ci-cd', CT, 'what-is-ci-cd', 'Continuous integration and delivery', [
 T('Continuous integration and delivery', 'Automating build, test and deploy', "Without automation, teams combine weeks of work at once and spend days fixing what broke. Continuous integration and delivery solve that. Here's how."),
 B('A typical pipeline', [
   ('Lint and unit tests first', 'Every push starts with cheap, fast checks: linting and unit tests.'),
   ('Build the image, then scan it', 'Next, build a container image and scan it for known vulnerabilities.'),
   ('Deploy to staging, smoke test, approve production', 'On main, deploy to staging, run smoke tests, then promote to production with an approval.'),
 ]),
 B('Three principles', [
   ('Fail fast', 'Fail fast: put quick checks first, so broken changes are rejected within minutes.'),
   ('Build once, deploy many', 'Build once, deploy many: the image tested in staging is the exact one released.'),
   ('No special manual deployments', 'And no special manual deployments. Everything goes through the same pipeline.'),
 ]),
 B('Deployment strategies', [
   ('Rolling: replace a few at a time', 'Rolling updates replace instances a few at a time.'),
   ('Blue/green: switch traffic, switch back', 'Blue green runs the new version beside the old one, then switches traffic. Rolling back means switching back.'),
   ('Canary and feature flags', 'Canary releases send a small share of traffic to the new version first. Feature flags ship code switched off, and turn it on later.'),
 ]),
 B('A healthy pipeline', [
   ('Runs in under 10–15 minutes', 'It runs in ten to fifteen minutes.'),
   ('Red main is the top priority', 'A broken main branch is the team’s top priority.'),
   ('Secrets come from the CI secret store', 'And secrets come from the CI platform’s secret store, never from the repository.'),
 ]),
 R(['Lint → test → build → scan → deploy', 'Fail fast, build once', 'Rolling, blue/green, canary'], "To recap: automate the path from commit to production, fail fast, build once, and choose a deployment strategy that fits your risk."),
]),
V('ci-cd', CT, 'workflows-jobs-steps', 'Workflows, jobs and steps', [
 T('GitHub Actions: workflows, jobs and steps', 'Your first workflow in YAML', "GitHub Actions runs automation straight from your repository. In this video, you'll read and write a real workflow."),
 C('Anatomy of a workflow', 'yaml', '''
name: CI
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt
      - run: pytest -q''', "Workflows live in dot github slash workflows. On says when it runs: pushes to main, and pull requests. Permissions keeps the automatic token minimal. Each job runs on a fresh runner, and steps either use a reusable action or run shell commands."),
 B('Jobs and dependencies', [
   ('Jobs run in parallel by default', 'Jobs run in parallel unless you say otherwise.'),
   ('needs: makes stages', 'Needs makes one job wait for another, so build only runs if test passes.'),
   ('Matrices test many versions', 'A matrix runs the same job across several versions or operating systems.'),
 ]),
 B('YAML pitfalls', [
   ('Spaces only, consistent indentation', '{YAML|yammel} uses spaces only, and indentation must be consistent.'),
   ('Quote "3.10"', 'Quote values like three point ten, or {YAML|yammel} turns them into the number three point one.'),
   ('Read the line GitHub reports', 'When a workflow is invalid, GitHub tells you the line. Start there.'),
 ]),
 B('Seeing results', [
   ('The Actions tab shows every run', 'The Actions tab shows every run, job and step, with full logs.'),
   ('Failed steps open automatically', 'Failed steps are expanded automatically.'),
   ('Required checks protect main', 'And required status checks stop broken code from being merged.'),
 ]),
 R(['on → jobs → steps', 'needs for stages, matrix for versions', 'Quote ambiguous YAML values'], "To recap: events trigger workflows, jobs run on runners, steps run in order, and required checks keep main healthy."),
]),
V('ci-cd', CT, 'secrets-and-delivery', 'Secrets, artifacts and delivering images', [
 T('Secrets, artifacts and delivering images', 'From a green build to a deployable release', "Testing is only half the story. In this video, you'll publish versioned images from CI, handle secrets safely, and gate production behind an approval."),
 C('Build and push to GHCR', 'yaml', '''
permissions:
  contents: read
  packages: write
steps:
  - uses: actions/checkout@v4
  - uses: docker/login-action@v3
    with:
      registry: ghcr.io
      username: ${{ github.actor }}
      password: ${{ secrets.GITHUB_TOKEN }}
  - uses: docker/build-push-action@v6
    with:
      push: true
      tags: ghcr.io/${{ github.repository }}:${{ github.sha }}''', "Grant packages write, log in to GitHub Container Registry with the built in token, then build and push. Tagging with the commit S H A means every image traces back to the exact code that built it."),
 B('Secrets', [
   ('Store them in repository or environment secrets', 'Store secrets in repository or environment settings, and read them through the secrets context.'),
   ('Never echo them; forks never receive them', 'Never print them. Pull requests from forks never receive them, which protects you from malicious contributions.'),
   ('Prefer OIDC for cloud access', 'For cloud deployments, prefer O I D C: the workflow gets short lived credentials, so there is no long lived key to leak.'),
 ]),
 B('Environments and approvals', [
   ('environment: production', 'Point a deploy job at an environment called production.'),
   ('Required reviewers pause the job', 'Configure required reviewers, and the job waits until someone approves.'),
   ("That's continuous delivery", "That's continuous delivery: always ready, released on approval."),
 ]),
 R(['Tag images with the commit SHA', 'Secrets via the secret store or OIDC', 'Approvals through environments'], "To recap: publish traceable images, keep secrets out of code and logs, and gate production with environments. The same ideas apply to GitLab CI and Jenkins."),
]),
])
