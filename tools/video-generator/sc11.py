from s import *
M, S, A, K = 'Monitoring & Observability', 'DevSecOps', 'Advanced DevOps', 'Career & Interview Preparation'
save('11-rest', [
V('monitoring-and-observability', M, 'metrics-logs-traces', 'Metrics, logs and traces', [
 T('Metrics, logs and traces', 'Knowing something is wrong before users tell you', "Monitoring answers known questions, like is the CPU high. Observability lets you answer questions you didn't know you'd need to ask. Let's look at the signals behind both."),
 B('The three signals', [
   ('Metrics: is something wrong, and how much?', 'Metrics are numbers over time. They tell you if something is wrong, and how much.'),
   ('Logs: what exactly happened?', 'Logs are timestamped events. They tell you what exactly happened.'),
   ('Traces: where in the chain?', 'Traces follow one request through many services. They show where it was slow or failed.'),
 ]),
 B('The four golden signals', [
   ('Latency (use p95/p99)', 'Latency, how long requests take. Watch percentiles like p ninety five, not just the average.'),
   ('Traffic', 'Traffic, requests per second.'),
   ('Errors', 'Errors, the rate of failed requests.'),
   ('Saturation', 'And saturation, how full the system is: CPU, memory, disk and queues.'),
 ]),
 B('Alert on symptoms, not causes', [
   ('Bad: CPU above 80%', 'A bad alert is CPU above eighty percent. CPU can be high while users are perfectly happy.'),
   ('Good: 2% of requests failing for 5 minutes', 'A good alert is: two percent of requests failing for five minutes. Users are affected.'),
   ('Every alert needs a runbook', 'Every alert should be actionable and link to a runbook, or people learn to ignore it.'),
 ]),
 B('SLIs, SLOs and error budgets', [
   ('SLI: the measurement', 'An S L I is the measurement, like the percentage of successful requests.'),
   ('SLO: the target, e.g. 99.9%', 'An S L O is the target, like ninety nine point nine percent over thirty days.'),
   ('Error budget: allowed failure', 'The error budget is the failure you can afford. About forty three minutes a month at ninety nine point nine.'),
 ]),
 R(['Metrics, logs, traces', 'Latency, traffic, errors, saturation', 'Alert on user-facing symptoms'], "To recap: collect all three signals, watch the golden four, and alert only on what users feel."),
]),
V('monitoring-and-observability', M, 'prometheus', 'Prometheus and PromQL', [
 T('Prometheus and {PromQL|prom Q L}', 'Scraping, querying and alerting', "Prometheus is the most widely used open source metrics system. In this video, you'll see how it collects metrics, how to query them, and how to write an alert."),
 B('How it collects', [
   ('Scrapes /metrics every 15 seconds', 'Prometheus pulls metrics by scraping a slash metrics endpoint on each target, every fifteen seconds.'),
   ('Exporters expose metrics for other systems', 'Exporters, like node exporter, expose metrics for systems that do not have their own.'),
   ('Alertmanager routes alerts', 'Alerts go to Alertmanager, which groups them and sends notifications.'),
 ]),
 C('PromQL essentials', 'promql', '''
up                                          # 1 if reachable
rate(http_requests_total[5m])               # requests per second
sum(rate(http_requests_total{status=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m]))      # error ratio''', "Up is one for each reachable target. Counters only ever grow, so wrap them in rate to get per second values. Dividing five hundreds by all requests gives your error ratio."),
 C('An alert rule', 'yaml', '''
- alert: HighErrorRate
  expr: error_ratio > 0.02
  for: 5m
  labels: { severity: page }
  annotations:
    summary: "More than 2% of requests are failing"''', "An alert rule has an expression, a for duration, labels and a summary. For five minutes means a brief spike won't wake anyone up."),
 R(['Pull-based scraping', 'rate() on counters', 'for: avoids flapping alerts'], "To recap: Prometheus scrapes targets, {PromQL|prom Q L} turns raw counters into rates and ratios, and alert rules with a for duration catch real problems."),
]),
V('monitoring-and-observability', M, 'grafana', 'Grafana dashboards and alerts', [
 T('Grafana dashboards and alerts', 'Dashboards people actually use', "Grafana turns metrics into dashboards. In this video, you'll connect it to Prometheus and design a dashboard that answers, is everything OK, in five seconds."),
 B('Getting connected', [
   ('Add Prometheus as a data source', 'Add Prometheus as a data source.'),
   ('Inside Docker, use http://prometheus:9090', 'Inside Docker, use the service name, prometheus port nine oh nine oh, not localhost.'),
   ('Change the default admin password', 'And change the default admin password on first login.'),
 ]),
 B('Designing a good dashboard', [
   ('Golden signals at the top', 'Put the golden signals at the top, with green, amber and red thresholds.'),
   ('Units on everything', 'Show units on every panel: seconds, percent, requests per second.'),
   ('Variables instead of copies', 'Use variables, like instance or namespace, instead of copying dashboards.'),
 ]),
 B('Dashboards and alerts as code', [
   ('Export dashboards as JSON into Git', 'Export dashboards as JSON and keep them in Git.'),
   ('Pick one alerting path', 'Use either Grafana alerting or Alertmanager as your main path, so you never get paged twice.'),
   ('Add Loki for logs next to metrics', 'Add Loki for logs, so you can jump from a spike straight to the logs from that minute.'),
 ]),
 R(['Connect data sources by service name', 'Golden signals first, with units', 'Dashboards in Git'], "To recap: connect Grafana, lead with the golden signals, and keep dashboards and alerts as code."),
]),
V('devsecops', S, 'shift-left-security', 'Shifting security left', [
 T('Shifting security left', 'Security checks in every pipeline', "If security is a review at the end, it either blocks releases or gets skipped. DevSecOps builds security checks into everyday work. Let's see how."),
 B('What can go wrong', [
   ('Leaked secrets and vulnerable dependencies', 'Secrets get committed, and dependencies carry known vulnerabilities.'),
   ('Insecure code and vulnerable images', 'Code has injection bugs, and base images contain outdated libraries.'),
   ('Misconfiguration and supply-chain attacks', 'Infrastructure gets misconfigured, and third party packages or actions can be compromised.'),
 ]),
 B('The checks', [
   ('Secret scanning', 'Secret scanning catches keys before they leak.'),
   ('SAST and dependency scanning', 'Static analysis finds insecure code, and dependency scanning finds known vulnerabilities.'),
   ('Image and IaC scanning', 'Image and infrastructure scanning catch vulnerable packages and risky settings like open databases.'),
 ]),
 C('Trivy in a pipeline', 'yaml', '''
- uses: aquasecurity/trivy-action@0.28.0
  with:
    image-ref: ghcr.io/acme/shop:${{ github.sha }}
    severity: CRITICAL,HIGH
    ignore-unfixed: true
    exit-code: "1"''', "Trivy scans the image and fails the build on critical or high vulnerabilities that have a fix available."),
 B('Being practical', [
   ("Don't fail on every low finding", "Don't fail builds on every low severity finding, or people will bypass the tool."),
   ('Start with critical/high, fixable', 'Start with critical and high issues that can be fixed.'),
   ('Tighten over time', 'Track the rest, and tighten over time.'),
 ]),
 R(['Shift checks into CI', 'Secrets, code, dependencies, images, IaC', 'Fail on what matters, tighten later'], "To recap: automate security checks in the pipeline, and roll them out in a way developers will keep using."),
]),
V('devsecops', S, 'secrets-and-hardening', 'Secrets management and hardening', [
 T('Secrets management and hardening', 'Credentials, least privilege and safe containers', "Most incidents start with a leaked credential or too much permission. In this video, you'll learn where secrets belong and how to harden containers and servers."),
 B('Where secrets belong', [
   ('Not in code, images or Git', 'Never put secrets in source code, Docker images, or Git.'),
   ('Runtime environment or a secrets manager', 'Inject them at runtime, from environment variables or a secrets manager.'),
   ('Short-lived credentials in CI', 'And in CI, prefer short lived credentials through O I D C.'),
 ]),
 B('If a secret leaks', [
   ('Revoke and rotate immediately', 'Revoke and rotate it immediately. Assume it has already been used.'),
   ('Check logs for misuse', 'Check the logs for unauthorised use.'),
   ('Add a guard so it cannot happen again', 'Then add a guard, like push protection, so it cannot happen again.'),
 ]),
 C('Hardened container settings', 'yaml', '''
securityContext:
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: ["ALL"]''', "In Kubernetes, this security context runs the container as non root, blocks privilege escalation, makes the filesystem read only, and drops every extra Linux capability."),
 B('Least privilege everywhere', [
   ('Narrow IAM policies and CI tokens', 'Keep I A M policies and CI tokens narrow.'),
   ('Kubernetes RBAC', 'Use role based access control in Kubernetes.'),
   ('SSH keys only, minimal open ports', 'On servers: S S H keys only, no root login, and only the ports you need.'),
 ]),
 R(['Secrets at runtime, never in code', 'Rotate first, investigate second', 'Non-root, minimal privileges'], "To recap: keep secrets out of artifacts, rotate fast when they leak, and give every person and service only the access it needs."),
]),
V('advanced-devops', A, 'gitops', 'GitOps with Argo CD', [
 T('GitOps with Argo CD', 'Git as the source of truth for your clusters', "With GitOps, a Git repository describes everything that should run, and an agent in the cluster keeps reality in sync. Let's see why teams love it."),
 B('How it works', [
   ('A config repo holds the desired state', 'A configuration repository holds the Kubernetes manifests for each environment.'),
   ('CI updates the image tag by pull request', 'When CI builds a new image, it opens a pull request that bumps the tag.'),
   ('Argo CD pulls and applies', 'Argo CD, running inside the cluster, notices the change and applies it.'),
 ]),
 B('Why teams like it', [
   ('Every change has an audit trail', 'Every change is a commit, with an author and a review.'),
   ('Rollback is git revert', 'Rolling back is just a git revert.'),
   ('No cluster credentials in CI, drift is corrected', 'CI never needs cluster credentials, and manual changes in the cluster are detected and reverted.'),
 ]),
 C('An Argo CD Application', 'yaml', '''
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata: { name: shop, namespace: argocd }
spec:
  source:
    repoURL: https://github.com/acme/shop-config
    path: envs/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: shop
  syncPolicy:
    automated: { prune: true, selfHeal: true }''', "An Application points Argo CD at a repository path and a destination namespace. Automated sync with self heal keeps the cluster exactly matching Git."),
 R(['Git is the source of truth', 'Pull-based deployment', 'Rollback = revert'], "To recap: GitOps makes deployments auditable, reversible and safer, with Argo CD keeping clusters in sync with Git."),
]),
V('advanced-devops', A, 'packaging-and-scaling', 'Helm, autoscaling and service meshes', [
 T('Helm, autoscaling and service meshes', 'Packaging and scaling Kubernetes apps', "As you run more services, copy pasting {YAML|yammel} stops scaling. In this video, you'll package apps with Helm, scale them automatically, and see when a service mesh helps."),
 C('Helm', 'bash', '''
helm install my-redis bitnami/redis --set auth.enabled=true
helm upgrade my-redis bitnami/redis -f values-prod.yaml
helm rollback my-redis 1
helm list''', "Helm charts are templated manifests with configurable values. Install, upgrade with a values file per environment, and roll back to any previous revision."),
 B('Autoscaling', [
   ('HPA changes replica counts', 'A horizontal Pod autoscaler adds or removes replicas based on metrics like CPU.'),
   ('It needs requests and metrics-server', 'It needs resource requests on your containers and the metrics server add on.'),
   ('Cluster autoscalers add nodes', 'Cluster autoscalers then add nodes when Pods have nowhere to run.'),
 ]),
 B('Service meshes', [
   ('mTLS, retries and traffic splitting', 'A service mesh adds encrypted service to service traffic, retries, timeouts and traffic splitting.'),
   ('No app code changes', 'It works through proxies, without changing your code.'),
   ("Adds complexity: you may not need one yet", "But it adds real complexity. Many teams don't need one until they run dozens of services."),
 ]),
 R(['Helm templates + values', 'HPA needs requests', 'Mesh only when you need it'], "To recap: package with Helm, scale with autoscalers, and adopt a service mesh only when the benefits outweigh the complexity."),
]),
V('advanced-devops', A, 'sre-practices', 'SRE practices, incidents and postmortems', [
 T('SRE practices, incidents and postmortems', 'How mature teams run production', "Site reliability engineering applies software engineering to operations. In this video, you'll learn how good teams respond to incidents and learn from them."),
 B('Incident response', [
   ('Acknowledge and assess impact', 'When an alert fires, acknowledge it and assess the impact: who is affected, and how badly.'),
   ('Mitigate first: roll back, scale, fail over', 'Mitigate first. Roll back, scale up or fail over to restore service, before hunting for the root cause.'),
   ('Communicate, then resolve and follow up', 'Keep stakeholders updated, then fix properly and write a postmortem.'),
 ]),
 B('Blameless postmortems', [
   ('Timeline and impact', 'Write a timeline and describe the impact.'),
   ('Systemic causes, not people', 'Look for systemic causes. People make mistakes; systems should make mistakes hard and recovery easy.'),
   ('Action items with owners', 'Finish with action items, each with an owner and a date.'),
 ]),
 B('Everyday reliability', [
   ('Reduce toil by automating it', 'Reduce toil, the manual, repetitive work, by automating it.'),
   ('Chaos engineering tests resilience', 'Chaos engineering deliberately injects failures, to prove systems degrade gracefully.'),
   ('Cost awareness is reliability too', 'And watch costs: right size, autoscale, and tag everything.'),
 ]),
 R(['Mitigate before root cause', 'Blameless postmortems', 'Automate toil'], "To recap: restore service first, learn without blame, and keep automating the boring work away."),
]),
V('career-and-interview-preparation', K, 'portfolio', 'Building a portfolio that gets interviews', [
 T('A portfolio that gets interviews', 'Show, don\'t list', "A resume line listing Docker, Kubernetes and Terraform is weak. A GitHub project where those tools build, test and deploy a real app is strong. Let's build that portfolio."),
 B('Three projects are enough', [
   ('A containerised app with CI/CD', 'First, a containerised app with a pipeline that tests, builds and publishes images.'),
   ('Infrastructure as code', 'Second, Terraform that creates cloud infrastructure, with remote state and plans on pull requests.'),
   ('Kubernetes with monitoring', 'Third, the app on Kubernetes with Prometheus and Grafana, ideally deployed with GitOps.'),
 ]),
 B('README checklist', [
   ('Summary, diagram, stack', 'A one sentence summary, an architecture diagram, and the tech stack.'),
   ('Tested run instructions', 'Run instructions that work on a fresh machine.'),
   ('Challenges and what you learned', 'And the challenges you hit and how you solved them. That is what interviewers ask about.'),
 ]),
 B('Resume tips', [
   ('Lead with impact', 'Lead with impact: built a pipeline that cut deploy time from thirty minutes to six.'),
   ('GitHub link at the top', 'Put your GitHub link at the top.'),
   ('Projects first, certifications second', 'Certifications help pass filters, but projects prove you can do the work.'),
 ]),
 R(['Three end-to-end projects', 'READMEs for busy readers', 'Impact-focused resume'], "To recap: build a few complete projects, document them well, and describe your work by its impact. The Projects section of this academy is designed for exactly this."),
]),
V('career-and-interview-preparation', K, 'interviews', 'Acing DevOps interviews', [
 T('Acing DevOps interviews', 'What each stage tests, and how to answer', "DevOps interviews test fundamentals, hands-on skills and how you think under pressure. In this video, you'll learn what to expect and how to answer well."),
 B('Typical stages', [
   ('Recruiter and technical screen', 'A recruiter screen, then a technical screen on Linux, networking, Git, Docker and CI CD.'),
   ('Hands-on task', 'A hands on task, like fixing a Dockerfile or writing a pipeline.'),
   ('System design and behavioural', 'Then system design, troubleshooting scenarios, and behavioural questions.'),
 ]),
 B('Scenario questions: show your method', [
   ('Check scope first', "For the website is down, first check the scope: everyone, or some users?"),
   ('Work through the layers', 'Then work through the layers: D N S, load balancer, service status, logs, and recent changes.'),
   ('Mitigate, then find the root cause', 'Mitigate first, for example by rolling back, then find the root cause. Think out loud.'),
 ]),
 B('STAR for behavioural questions', [
   ('Situation and task', 'Describe the situation and your task.'),
   ('Action', 'Explain the action you took.'),
   ('Result', 'And the result, ideally with a number. Your academy projects make great stories.'),
 ]),
 B("When you don't know", [
   ('Say so honestly', "Say you haven't used it."),
   ('Reason from what you know', 'Then reason from similar tools you do know.'),
   ('Never bluff', 'Honesty plus reasoning is a good answer. Bluffing is not.'),
 ]),
 R(['Expect fundamentals + hands-on', 'Think out loud, layer by layer', 'STAR stories, honest reasoning'], "To recap: prepare fundamentals, show a clear method, tell structured stories, and be honest. Practise in Interview Prep and with the AI mentor."),
]),
V('career-and-interview-preparation', K, 'career-paths', 'Career paths and your first 90 days', [
 T('Career paths and your first 90 days', 'Where DevOps can take you', "DevOps skills open several related roles. In this final video, we'll look at those paths and how to make a strong start in a new job."),
 B('Related roles', [
   ('DevOps engineer', 'DevOps engineers focus on pipelines, automation and infrastructure.'),
   ('SRE and platform engineer', 'Site reliability engineers focus on reliability and incidents, and platform engineers build internal tools that help developers ship safely.'),
   ('Cloud and security engineers', 'Cloud engineers specialise in a provider, and DevSecOps engineers bring security into delivery. Read the responsibilities, not just the title.'),
 ]),
 B('Your first 90 days', [
   ('Weeks 1–4: learn and ship something small', 'In the first month, learn the architecture, read runbooks and postmortems, and ship something small.'),
   ('Weeks 5–8: automate a piece of toil', 'In the second month, automate a piece of toil and improve documentation you struggled with.'),
   ('Weeks 9–12: own a project end to end', 'In the third month, own a small project end to end, and shadow the on call rotation.'),
 ]),
 B('Keep growing', [
   ('Read postmortems and contribute to open source', 'Read other companies’ postmortems, and contribute to open source. Documentation fixes count.'),
   ('Teach what you learn', 'Teach what you learn, for example in blog posts about your projects.'),
   ('Keep revisiting fundamentals', 'And keep revisiting fundamentals. Senior engineers are often just very good at Linux and networking.'),
 ]),
 R(['Many paths share one skill set', 'Learn, automate, own', 'Keep learning in public'], "To recap: DevOps skills lead to several great careers. Start a new job by learning, then automating, then owning. Congratulations on finishing the course videos, and good luck."),
]),
])
