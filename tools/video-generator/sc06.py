from s import *
CT = 'Docker & Containerization'
save('06-docker', [
V('docker-and-containerization', CT, 'why-containers', 'Containers, images and Docker architecture', [
 T('Containers, images and Docker', '"It works on my machine" — solved', "Apps need a specific runtime, libraries and settings, and machines differ. Containers package all of that, so an app runs the same everywhere. Let's see how."),
 B('Containers versus virtual machines', [
   ('VMs include a full operating system', 'A virtual machine includes a whole guest operating system. It is measured in gigabytes and boots in minutes.'),
   ('Containers share the host kernel', 'A container shares the host Linux kernel and isolates just the process. It starts in about a second.'),
   ('Namespaces isolate, cgroups limit', 'Linux namespaces provide the isolation, and control groups limit CPU and memory.'),
 ]),
 B('The pieces', [
   ('Image: a read-only template', 'An image is a read only template, built in layers.'),
   ('Container: a running image', 'A container is a running instance of an image. One image can run as many containers.'),
   ('Registry: where images are shared', 'A registry, like Docker Hub or GitHub Container Registry, stores and shares images.'),
 ]),
 C('Your first containers', 'bash', '''
docker run -d --name web -p 8080:80 nginx
docker ps
curl -I http://localhost:8080
docker logs web
docker stop web && docker rm web''', "Docker run dash D starts {nginx|engine X} in the background. Dash P eight zero eight zero colon eighty maps a port on your machine to the container. Then list it, test it with curl, read its logs, stop it and remove it."),
 B('Two common gotchas', [
   ('-p is host:container', 'Port mapping is host first, then container. Forgetting it is the classic, the container is running but I cannot reach it.'),
   ('Pin versions, avoid latest', 'And avoid the latest tag in production. Pin a version, so deployments are repeatable.'),
 ]),
 R(['Containers share the kernel', 'Image → container, stored in a registry', 'docker run -d --name -p'], "To recap: containers are light and consistent, images are templates, and docker run with a name and a port is your daily starting point."),
]),
V('docker-and-containerization', CT, 'docker-commands', 'Working with containers day to day', [
 T('Working with containers day to day', 'Inspect, debug and clean up', "Once containers are running, you need to configure, inspect and debug them. This video covers the commands you'll use every day."),
 C('Useful run flags', 'bash', '''
docker run -d --name api \\
  -p 3000:3000 \\
  -e NODE_ENV=production \\
  -v "$PWD/data:/app/data" \\
  --restart unless-stopped \\
  --memory 512m \\
  myorg/api:1.2.0''', "Dash E sets environment variables, dash V mounts a folder, restart unless stopped brings it back after crashes and reboots, and dash dash memory caps its RAM."),
 C('Debugging', 'bash', '''
docker logs -f api          # follow logs
docker exec -it api sh      # shell inside
docker inspect api          # full config as JSON
docker stats                # live CPU and memory''', "Follow logs with dash F, open a shell inside a running container with exec dash I T, inspect its full configuration, and watch resource use with stats."),
 B('When a container disappears', [
   ('It exits when its main process ends', 'A container stops as soon as its main process ends.'),
   ('docker ps -a shows stopped ones', 'Docker P S dash A shows stopped containers too.'),
   ('docker logs explains why', 'And docker logs usually tells you why it stopped.'),
 ]),
 C('Cleaning up', 'bash', '''
docker container prune
docker image prune
docker system df
docker system prune''', "Docker can quietly fill a disk. Prune removes stopped containers and unused images, and system D F shows what's using space. Cleaning up is routine maintenance on servers and CI runners."),
 R(['-e, -v, --restart, --memory', 'logs, exec, inspect, stats', 'Prune regularly'], "To recap: configure with flags, debug with logs and exec, and prune regularly."),
]),
V('docker-and-containerization', CT, 'dockerfiles', 'Writing good Dockerfiles', [
 T('Writing good Dockerfiles', 'Caching, multi-stage builds and security', "A Dockerfile is the recipe for an image. In this video, you'll write one the way experienced teams do: fast to rebuild, small, and secure."),
 C('A simple Dockerfile', 'dockerfile', '''
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER nobody
EXPOSE 8000
CMD ["python", "app.py"]''', "Start from a small official base, set the working directory, install dependencies, copy the code, switch to a non root user, and set the start command. Run happens at build time, and C M D happens when the container starts."),
 B('Order for caching', [
   ('Each instruction is a cached layer', 'Every instruction creates a layer, and unchanged layers are reused.'),
   ('Install dependencies before copying code', 'Copy the requirements file and install before copying the rest of the code.'),
   ('Then code edits rebuild in seconds', 'Then editing your code does not reinstall every package.'),
 ]),
 B('Multi-stage builds', [
   ('Build in one stage', 'Compile or bundle the app in a build stage, with all the tools it needs.'),
   ('Copy only the result into a slim stage', 'Copy only the finished output into a slim runtime stage.'),
   ('Smaller, faster, safer images', 'The result is smaller, faster to pull, and has far fewer vulnerabilities.'),
 ]),
 B('Security basics', [
   ('Run as a non-root USER', 'Run as a non root user.'),
   ('Never COPY secrets into an image', 'Never copy a dot E N V file or keys into an image. Anyone who pulls it can read them.'),
   ('.dockerignore and image scanning', 'Use a docker ignore file, and scan images for known vulnerabilities in CI.'),
 ]),
 R(['RUN at build, CMD at start', 'Dependencies before code', 'Multi-stage, non-root, no secrets'], "To recap: order your Dockerfile for caching, use multi stage builds, and keep images small, non root and secret free."),
]),
V('docker-and-containerization', CT, 'volumes-networks-compose', 'Volumes, networks and Docker Compose', [
 T('Volumes, networks and Compose', 'Persistent data and multi-container apps', "Real apps have more than one container and data that must survive restarts. In this video, you'll use volumes, networks and Docker Compose."),
 B('Containers are disposable, data is not', [
   ('Data inside a container is lost on removal', 'Anything written inside a container disappears when the container is removed.'),
   ('Named volumes for databases', 'Use named volumes for databases and app data.'),
   ('Bind mounts for development', 'Use bind mounts to share a folder from your machine while developing.'),
 ]),
 B('Networks', [
   ('Containers on one network find each other by name', 'On a user defined network, containers reach each other by name, through Docker’s built in D N S.'),
   ('The app connects to db:5432', 'So the app simply connects to D B colon five four three two.'),
   ('Publish only what users need', "Publish only the app's port. The database stays private."),
 ]),
 C('Docker Compose', 'yaml', '''
services:
  web:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_HOST: db
  db:
    image: postgres:16
    volumes: [pgdata:/var/lib/postgresql/data]
volumes:
  pgdata:''', "Compose describes the whole app in one {YAML|yammel} file: a web service built from your Dockerfile, and a database with a named volume. Compose also creates the network, so web reaches D B by name."),
 C('Compose commands', 'bash', '''
docker compose up -d --build
docker compose ps
docker compose logs -f web
docker compose down       # volumes kept
docker compose down -v    # volumes deleted!''', "Up dash D dash dash build starts everything, P S lists it, and logs follows a service. Down stops it but keeps your data, while down dash V also deletes volumes, so be careful."),
 R(['Volumes for data that must survive', 'Name-based networking', 'Compose for multi-container apps'], "To recap: keep data in volumes, connect services by name, and describe the whole app with Compose. At larger scale, Kubernetes takes over."),
]),
])
