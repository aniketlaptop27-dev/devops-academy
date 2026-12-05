from s import *
CT = 'Kubernetes'
save('10-kubernetes', [
V('kubernetes', CT, 'why-kubernetes', 'Why Kubernetes, and how a cluster works', [
 T('Why Kubernetes', 'The control plane, nodes and desired state', "Docker runs containers on one machine. Real services need many copies across many machines, automatic restarts and zero downtime updates. That's what Kubernetes does."),
 B('Desired state', [
   ('Declare what you want', 'You declare what you want: for example, three copies of this image, reachable on port eighty.'),
   ('Controllers keep it true', 'Controllers constantly compare what you asked for with what is actually running.'),
   ('Failed Pods are recreated automatically', 'If a node dies, its Pods are recreated somewhere else, automatically.'),
 ]),
 B('The control plane', [
   ('API server: the front door', 'The A P I server is the front door. Every command goes through it.'),
   ('{etcd|et see dee} stores the state', '{etcd|et see dee} is the database that stores the cluster state.'),
   ('Scheduler and controller manager', 'The scheduler picks a node for each Pod, and the controller manager runs the control loops.'),
 ]),
 B('Worker nodes', [
   ('kubelet starts and watches containers', 'On every node, the kubelet starts and watches containers.'),
   ('kube-proxy handles Service networking', 'Kube proxy handles Service networking.'),
   ('Local or managed clusters', 'For learning, use minikube or kind. In production, managed services like E K S run the control plane for you.'),
 ]),
 C('First kubectl commands', 'bash', '''
minikube start
kubectl get nodes
kubectl get pods -A
kubectl explain deployment.spec''', "Start a local cluster with minikube. {kubectl|cube control} get nodes and get pods show what's running. {kubectl|cube control} explain documents every field of every resource, so use it whenever you forget the {YAML|yammel} structure."),
 R(['Declare desired state', 'Control plane + worker nodes', 'kubectl get, describe, explain'], "To recap: Kubernetes keeps reality matching your declared state, using a control plane and worker nodes, and you talk to it with {kubectl|cube control}."),
]),
V('kubernetes', CT, 'pods-deployments', 'Pods, ReplicaSets and Deployments', [
 T('Pods and Deployments', 'Run, scale, update and roll back', "In this video, you'll deploy an application with a Deployment, scale it, update it with zero downtime, and roll it back."),
 C('A Deployment', 'yaml', '''
apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
spec:
  replicas: 3
  selector: { matchLabels: { app: web } }
  template:
    metadata: { labels: { app: web } }
    spec:
      containers:
        - name: web
          image: nginx:1.27''', "A Deployment asks for three replicas of a Pod template. The selector must match the template's labels. That mismatch is one of the most common Kubernetes errors."),
 C('Operating it', 'bash', '''
kubectl apply -f deployment.yaml
kubectl scale deployment web --replicas=5
kubectl set image deployment/web web=nginx:1.28
kubectl rollout status deployment/web
kubectl rollout undo deployment/web''', "Apply creates or updates it. Scale changes the replica count. Set image starts a rolling update, which replaces Pods gradually, and rollout undo takes you back in one command."),
 B('Pod states to recognise', [
   ('Pending: nowhere to schedule it', 'Pending means no node has room for it.'),
   ('ImagePullBackOff: wrong image or credentials', 'Image pull back off means a wrong image name, or missing registry credentials.'),
   ('CrashLoopBackOff: read logs --previous', 'Crash loop back off means it keeps exiting. Read the logs with dash dash previous.'),
 ]),
 R(['Deployments manage replicas', 'Selector must match labels', 'apply, scale, set image, rollout undo'], "To recap: Deployments keep the right number of Pods running, update them gradually, and roll back in one command. Describe and logs explain almost every failure."),
]),
V('kubernetes', CT, 'services-namespaces', 'Services, Ingress and namespaces', [
 T('Services, Ingress and namespaces', 'Stable addresses for changing Pods', "Pods come and go, and their addresses change every time. In this video, you'll give them stable names with Services, route web traffic with Ingress, and organise them with namespaces."),
 C('A Service', 'yaml', '''
apiVersion: v1
kind: Service
metadata: { name: web }
spec:
  selector: { app: web }
  ports:
    - port: 80
      targetPort: 80''', "A Service selects Pods by label and gives them one stable name and address. Other Pods simply call http colon slash slash web."),
 B('Service types', [
   ('ClusterIP: inside the cluster', 'Cluster I P, the default, is reachable only inside the cluster.'),
   ('NodePort: on every node', 'Node port exposes it on every node, which is handy with minikube.'),
   ('LoadBalancer: a cloud load balancer', 'Load balancer asks the cloud for a real load balancer.'),
 ]),
 B('Ingress and debugging', [
   ('Ingress routes by host and path', 'Ingress routes web traffic by host name and path, through an ingress controller.'),
   ('Empty endpoints = selector mismatch', 'If {kubectl|cube control} get endpoints is empty, the selector matches no ready Pods.'),
   ('port-forward for quick tests', 'Port forward lets you reach a Service from your own machine for quick tests.'),
 ]),
 B('Namespaces', [
   ('Separate teams and environments', 'Namespaces separate teams and environments inside one cluster.'),
   ('Add -n to commands', 'Add dash N to target a namespace.'),
   ('They scope quotas and access', 'They also scope quotas and access control.'),
 ]),
 R(['Services give stable names', 'ClusterIP, NodePort, LoadBalancer, Ingress', 'Check endpoints when traffic fails'], "To recap: Services and Ingress make Pods reachable, namespaces keep things organised, and empty endpoints are the first thing to check."),
]),
V('kubernetes', CT, 'configmaps-secrets', 'ConfigMaps, Secrets and storage', [
 T('ConfigMaps, Secrets and storage', 'Build once, configure per environment', "The same image should run in staging and production, with only configuration changing. In this video, you'll inject configuration and secrets, and give Pods storage that survives restarts."),
 C('Configuration from the outside', 'yaml', '''
envFrom:
  - configMapRef: { name: web-config }
  - secretRef: { name: web-secrets }''', "ConfigMaps hold normal settings, like log level. Secrets hold sensitive values. Env from loads them all into the container as environment variables."),
 B('Secrets are not encrypted by default', [
   ('Only base64-encoded', 'By default, Secrets are only base sixty four encoded, which anyone can decode.'),
   ('Restrict access with RBAC', 'Restrict who can read them with role based access control, and enable encryption at rest.'),
   ('Keep real values out of Git', 'Never commit real values. Use tools like External Secrets or Sealed Secrets.'),
 ]),
 B('Storage', [
   ('PersistentVolumeClaims outlive Pods', 'A persistent volume claim gives a Pod storage that outlives it.'),
   ('StatefulSets for databases', 'StatefulSets give each replica a stable name and its own volume.'),
   ('Managed databases are often better', 'In practice, a managed database service is often the better choice.'),
 ]),
 B('Health probes', [
   ('Readiness: send me traffic?', 'A readiness probe decides whether a Pod receives traffic.'),
   ('Liveness: restart me?', 'A liveness probe restarts a stuck container.'),
   ('Start with readiness', 'Start with readiness. Aggressive liveness probes cause restart loops.'),
 ]),
 R(['ConfigMaps for settings, Secrets for secrets', 'PVCs for data', 'Readiness before liveness'], "To recap: keep configuration outside the image, protect Secrets properly, persist data with volumes, and use probes carefully."),
]),
])
