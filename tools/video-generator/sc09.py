from s import *
CT = 'Terraform'
A = 'Ansible'
save('09-terraform-ansible', [
V('terraform', CT, 'why-iac', 'Why Infrastructure as Code', [
 T('Why Infrastructure as Code', 'Declarative infrastructure and the Terraform workflow', "Clicking around a cloud console is slow, error prone and impossible to review. Infrastructure as code fixes that. In this video, you'll meet Terraform and its core workflow."),
 B('What IaC gives you', [
   ('Infrastructure in versioned files', 'Infrastructure lives in text files, versioned in Git.'),
   ('Reviewed in pull requests', 'Changes are reviewed in pull requests, like any other code.'),
   ('Identical environments, every time', 'And the same code builds identical development, staging and production environments.'),
 ]),
 C('Your first configuration', 'hcl', '''
resource "local_file" "hello" {
  filename = "${path.module}/hello.txt"
  content  = "Hello from Terraform\\n"
}''', "This example uses the local provider, so it creates a file on your machine. No cloud account and no cost. A resource block has a type, a name, and arguments."),
 C('The workflow', 'bash', '''
terraform init      # download providers
terraform fmt       # format
terraform validate  # check syntax
terraform plan      # preview changes
terraform apply     # make it so
terraform destroy   # remove everything''', "Init downloads providers. Plan previews exactly what will change, and apply makes it happen. Destroy removes everything the configuration manages. The plan is the superpower: you see the impact before anything changes."),
 B('Declarative and idempotent', [
   ('Describe the end state', 'You describe the end state, not the steps.'),
   ('A second apply says "No changes"', 'Run apply twice, and the second run reports no changes.'),
   ('Read every plan, especially replacements', 'In a plan, a minus slash plus means destroy and recreate. On a database, that is a red flag.'),
 ]),
 R(['Infrastructure in Git, reviewed like code', 'init → plan → apply → destroy', 'Declarative and idempotent'], "To recap: infrastructure as code makes infrastructure reviewable and repeatable, and Terraform's plan shows you every change before it happens."),
]),
V('terraform', CT, 'resources-variables-outputs', 'Resources, variables and outputs', [
 T('Resources, variables and outputs', 'Building a parameterised AWS setup', "Real configurations need inputs and outputs. In this video, you'll build a small web server on AWS with variables, outputs, data sources and references."),
 C('Variables', 'hcl', '''
variable "region" {
  type    = string
  default = "eu-west-1"
}
variable "instance_type" {
  type    = string
  default = "t3.micro"
}''', "Variables are inputs with types and defaults. You can set them in a T F vars file, with dash var, or through environment variables. Never commit secrets in vars files."),
 C('Resources and references', 'hcl', '''
resource "aws_security_group" "web" {
  name = "web-sg"
}
resource "aws_instance" "web" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  vpc_security_group_ids = [aws_security_group.web.id]
}''', "A data source looks up the latest Ubuntu image. The instance refers to the security group's I D, and that reference tells Terraform to create the security group first. You never order resources by hand."),
 C('Outputs', 'hcl', '''
output "public_ip" {
  value = aws_instance.web.public_ip
}''', "Outputs print useful values after apply, like the server's public address, and expose them to other configurations."),
 B('Before you apply', [
   ('This creates real, billable resources', 'This example creates real cloud resources.'),
   ('Use the free tier', 'Use the free tier sizes.'),
   ('terraform destroy when you finish', 'And run terraform destroy as soon as you are done.'),
 ]),
 R(['Variables in, outputs out', 'References build the dependency graph', 'Destroy after practising'], "To recap: parameterise with variables, connect resources with references, expose results with outputs, and always clean up."),
]),
V('terraform', CT, 'state-and-modules', 'State, remote backends and modules', [
 T('State, remote backends and modules', 'How teams use Terraform safely', "Terraform remembers what it manages in a state file. In this video, you'll learn why state matters, how teams share it safely, and how modules keep code reusable."),
 B('What state is', [
   ('Maps your code to real resource IDs', 'State maps each resource in your code to a real resource I D in the cloud.'),
   ('Plans compare code, state and reality', 'Every plan compares your code, the state, and reality.'),
   ('It can contain secrets: never commit it', 'State can contain secrets in plain text, so never commit it to Git.'),
 ]),
 C('Remote state with locking', 'hcl', '''
terraform {
  backend "s3" {
    bucket       = "acme-terraform-state"
    key          = "prod/network.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}''', "Teams store state remotely, here in an S 3 bucket with encryption. Locking stops two people, or two pipelines, from applying at the same time and corrupting it."),
 B('Modules', [
   ('A reusable folder of Terraform', 'A module is a folder of Terraform code with its own variables and outputs.'),
   ('Same module, different inputs per environment', 'Staging and production call the same module with different inputs.'),
   ('The Registry has community modules', 'The Terraform Registry also has community modules, like a complete V P C.'),
 ]),
 B('Terraform in CI', [
   ('Plan on pull requests', 'On every pull request, format check, validate and plan.'),
   ('A human reviews the plan', 'A reviewer reads the plan.'),
   ('Apply on merge, never from laptops', 'On merge, the pipeline applies it. Nobody applies to production from a laptop.'),
 ]),
 R(['Never commit state', 'Remote, encrypted, locked backends', 'Modules + plan-on-PR'], "To recap: protect state, share it with a locked remote backend, reuse code with modules, and let CI apply reviewed plans."),
]),
V('ansible', A, 'inventory-and-adhoc', 'Configuration management and inventories', [
 T('Ansible: inventories and ad-hoc commands', 'Agentless configuration over SSH', "Terraform creates servers. Ansible configures what runs on them: packages, files, users and services. In this video, you'll describe your servers and run your first commands."),
 B('Why Ansible', [
   ('Agentless: just SSH and Python', 'Ansible is agentless. It connects over S S H and needs nothing installed on the servers except Python.'),
   ('Modules describe desired state', 'Modules describe the state you want, like nginx is installed.'),
   ('Idempotent: changed, then ok', 'So running the same thing twice changes something the first time, and nothing the second time.'),
 ]),
 C('An inventory', 'ini', '''
[web]
web1 ansible_host=203.0.113.11
web2 ansible_host=203.0.113.12

[all:vars]
ansible_user=ubuntu''', "An inventory lists your hosts in groups. Here, a web group with two servers, and a variable that applies to every host."),
 C('Ad-hoc commands', 'bash', '''
ansible all -i inventory.ini -m ping
ansible web -i inventory.ini -a "uptime"
ansible web -i inventory.ini -m apt \\
  -a "name=nginx state=present" --become''', "Dash M picks a module and dash A passes arguments. The ping module checks that Ansible can log in. Dash dash become uses {sudo|sue doo}, for tasks like installing packages."),
 R(['Terraform creates, Ansible configures', 'Inventories group hosts', 'Modules are idempotent'], "To recap: Ansible configures servers over S S H, inventories organise them, and modules make repeated runs safe. Next, we'll write playbooks."),
]),
V('ansible', A, 'playbooks', 'Playbooks, handlers, variables and roles', [
 T('Playbooks, handlers and roles', 'Repeatable server configuration', "Ad-hoc commands are fine for quick checks. For real work, you write playbooks. In this video, you'll write one, add a handler, and organise it into a role."),
 C('A playbook', 'yaml', '''
- name: Configure web servers
  hosts: web
  become: true
  tasks:
    - name: Install nginx
      ansible.builtin.apt: { name: nginx, state: present }
    - name: Deploy home page
      ansible.builtin.template:
        src: index.html.j2
        dest: /var/www/html/index.html
      notify: Reload nginx
  handlers:
    - name: Reload nginx
      ansible.builtin.service: { name: nginx, state: reloaded }''', "A play targets a group of hosts and lists tasks. This one installs {nginx|engine X} and deploys a templated home page. The template task notifies a handler, which reloads {nginx|engine X} only if the page actually changed."),
 B('Running it safely', [
   ('--check --diff first', 'Run with dash dash check and dash dash diff first, to preview changes.'),
   ('Read the PLAY RECAP', 'Read the play recap. Unreachable means S S H failed, and failed means a task errored.'),
   ('Second run: changed=0', 'A second run should show changed equals zero.'),
 ]),
 B('Variables, roles and secrets', [
   ('group_vars and host_vars', 'Put variables in group vars and host vars folders.'),
   ('Roles bundle tasks, handlers and templates', 'Roles bundle tasks, handlers, templates and defaults, so you can reuse them across projects.'),
   ('Ansible Vault encrypts secrets', 'And Ansible Vault encrypts files with passwords, so they can live safely in Git.'),
 ]),
 R(['Plays map hosts to tasks', 'Handlers run only on change', 'Roles for reuse, Vault for secrets'], "To recap: playbooks make configuration repeatable, handlers avoid needless restarts, and roles and Vault keep things organised and safe."),
]),
])
