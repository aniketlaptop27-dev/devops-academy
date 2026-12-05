from s import *
CT = 'Cloud & AWS'
save('08-aws', [
V('cloud-and-aws', CT, 'what-is-cloud', 'What cloud computing is', [
 T('What cloud computing is', 'Service models, regions and shared responsibility', "Cloud computing means renting servers, storage and networks on demand, paying for what you use, and creating them in minutes with an API call. Let's cover the fundamentals."),
 B('Service models', [
   ('IaaS: you manage the OS and up', 'Infrastructure as a service, like E C 2 virtual machines: you manage the operating system and everything above it.'),
   ('PaaS: you manage the app', 'Platform as a service: you bring the app, and the provider runs everything below it.'),
   ('SaaS and serverless', 'Software as a service is a finished product, like GitHub. Serverless lets you run just functions.'),
 ]),
 B('Regions and availability zones', [
   ('A region is a geographic area', 'A region is a geographic area with its own data centres.'),
   ('Availability zones are isolated sites', 'Each region has several availability zones, isolated sites with separate power and networking.'),
   ('Production runs in at least two zones', 'Production systems run in at least two zones, so one site failing does not take them down.'),
 ]),
 B('Shared responsibility', [
   ('AWS secures the cloud', 'The provider secures the cloud itself: buildings, hardware and the virtualisation layer.'),
   ('You secure what you put in it', 'You secure what you put in it: who can log in, which ports are open, and whether data is encrypted.'),
   ('Most breaches are misconfigurations', 'Most cloud breaches are customer mistakes: public storage buckets, leaked keys and open databases.'),
 ]),
 B('Cost: what beginners forget', [
   ('Set a budget alert first', 'Before creating anything, set a budget alert.'),
   ('Use the free tier and small sizes', 'Use the free tier and the smallest sizes for practice.'),
   ('Tag everything and delete after labs', 'Tag everything, and delete resources when a lab is done. Some, like NAT gateways, cost money even when idle.'),
 ]),
 R(['IaaS, PaaS, SaaS, serverless', 'Regions and availability zones', 'You secure what you put in the cloud'], "To recap: understand the service models, spread across zones, own your side of security, and watch your costs from day one."),
]),
V('cloud-and-aws', CT, 'core-aws-services', 'Core AWS services: IAM, EC2, S3 and VPC', [
 T('Core AWS services', 'IAM, EC2, S3 and VPC', "Almost every AWS architecture uses four services: I A M, E C 2, S 3 and V P C. In this video, you'll learn what each one does and how to use it safely."),
 B('IAM: who can do what', [
   ('Lock away the root user with MFA', 'The root user owns the account. Turn on multi factor authentication, then stop using it.'),
   ('Roles for services, policies for permissions', 'Services use roles to get temporary credentials, and policies grant specific actions on specific resources.'),
   ('Least privilege, no long-lived keys', 'Follow least privilege, and prefer roles over long lived access keys.'),
 ]),
 B('EC2 and S3', [
   ('EC2: virtual machines', 'E C 2 gives you virtual machines: pick an image, a size, a subnet, a security group and a key pair.'),
   ('User data runs a script at first boot', 'User data runs a script at first boot, for example to install a web server.'),
   ('S3: object storage in buckets', 'S 3 stores files in buckets, for backups, websites, logs and Terraform state. Keep public access blocked unless you really mean it.'),
 ]),
 B('VPC: your network', [
   ('Public subnets route to the internet', 'A V P C is your private network. Public subnets have a route to an internet gateway.'),
   ('Private subnets use a NAT gateway', 'Private subnets reach out through a NAT gateway, but cannot be reached from the internet.'),
   ('Security groups are stateful firewalls', 'Security groups are firewalls on instances. Open four four three to the world, and S S H only to your own address.'),
 ]),
 C('The AWS CLI', 'bash', '''
aws sts get-caller-identity
aws s3 cp report.pdf s3://my-bucket/
aws ec2 describe-instances --output table''', "When you see access denied, the first command to run is A W S S T S get caller identity. It shows exactly which identity the command line is using. Then S 3 copy works like copy, and describe instances lists your machines."),
 R(['IAM roles and least privilege', 'EC2 for compute, S3 for objects', 'VPC subnets and security groups'], "To recap: control access with I A M, compute with E C 2, store with S 3, and isolate with a V P C. Always clean up after practising."),
]),
])
