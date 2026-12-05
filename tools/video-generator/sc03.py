from s import *
CT = 'Computer Networking'
save('03-networking', [
V('computer-networking', CT, 'ip-addresses-and-ports', 'IP addresses, subnets and ports', [
 T('IP addresses, subnets and ports', 'How machines find each other', "Most can't-connect problems are networking problems. In this video, you'll learn how machines are addressed, how address ranges are written, and how one machine runs many services."),
 B('Addresses', [
   ('Every device has an IP address', 'Every device on a network has an I P address, like ten dot zero dot one dot twenty five.'),
   ('Private ranges stay inside networks', 'Private ranges, starting with ten, one seven two sixteen, or one nine two one six eight, are used inside networks and are not reachable from the internet.'),
   ('127.0.0.1 is this machine', 'And one two seven dot zero dot zero dot one always means this machine, also called localhost.'),
 ]),
 B('Subnets and CIDR', [
   ('10.0.0.0/16 = 65,536 addresses', 'The number after the slash says how many bits are fixed. A slash sixteen gives about sixty five thousand addresses, a typical cloud network.'),
   ('/24 = 256 addresses', 'A slash twenty four gives two hundred and fifty six addresses, a typical subnet.'),
   ('/32 = exactly one address', 'And a slash thirty two means exactly one address, which is common in firewall rules.'),
 ]),
 B('Ports: many services on one machine', [
   ('22 SSH, 80 HTTP, 443 HTTPS', 'An I P address gets you to a machine, and a port gets you to a program on it. Twenty two is S S H, eighty is H T T P, and four four three is H T T P S.'),
   ('5432 PostgreSQL, 6379 Redis', 'Databases have their own ports, like five four three two for Postgres.'),
   ('TCP is reliable, UDP is fast', 'T C P is reliable and ordered, which suits web traffic. U D P is fast but makes no promises, which suits D N S lookups and video.'),
 ]),
 C('Look at your own network', 'bash', '''
ip a           # interfaces and addresses
ip route       # "default via" = your gateway
ss -tuln       # listening ports
ping -c 3 8.8.8.8''', "I P A shows your addresses, I P route shows your gateway, and S S dash T U L N shows which ports are listening. Zero zero zero zero means every interface, while one two seven means only this machine. That difference explains many connection problems."),
 R(['IP gets you to the machine', 'Port gets you to the program', 'CIDR describes ranges'], "To recap: addresses find machines, ports find programs, and CIDR notation describes ranges, which you'll use constantly in the cloud."),
]),
V('computer-networking', CT, 'dns-and-http', 'DNS, HTTP and HTTPS', [
 T('DNS, HTTP and HTTPS', 'What happens when you open a website', "What actually happens when you type a website address and press enter? In this video, we'll follow the request from the name to the response."),
 B('The journey of a request', [
   ('DNS turns the name into an IP', 'First, D N S turns the name into an I P address.'),
   ('TCP connects, TLS encrypts', 'Next, the browser opens a T C P connection on port four four three, and a T L S handshake checks the certificate and sets up encryption.'),
   ('HTTP request, HTTP response', 'Finally, the browser sends an H T T P request, and the server returns a response with a status code.'),
 ]),
 B('DNS records', [
   ('A record: name to IPv4', 'An A record maps a name to an I P address.'),
   ('CNAME: an alias for another name', 'A C name points one name at another name.'),
   ('TTL: how long answers are cached', "Every record has a T T L, how long it's cached. After a change, old answers can linger until it expires. That's why people joke: it's always D N S."),
 ]),
 B('Status codes', [
   ('2xx success, 3xx redirect', 'Two hundreds mean success, and three hundreds mean redirect.'),
   ('4xx: the client did something wrong', 'Four hundreds are client errors: four oh four not found, four oh one unauthorized, four two nine too many requests.'),
   ('5xx: the server failed', 'Five hundreds are server errors. A five oh two from a load balancer usually means the app behind it is down.'),
 ]),
 C('curl: the DevOps browser', 'bash', '''
curl -I https://example.com     # headers only
curl -v https://example.com     # everything, incl. TLS
dig example.com +short          # DNS answer''', "Curl dash capital I shows just the headers, and curl dash V shows the whole conversation, including the certificate. Dig shows the D N S answer. Together they let you check every step by hand."),
 R(['DNS → TCP → TLS → HTTP', 'Status codes tell you who failed', 'curl and dig check each step'], "To recap: a request moves through D N S, T C P, T L S and H T T P, and status codes tell you where things went wrong."),
]),
V('computer-networking', CT, 'firewalls-and-debugging', 'Firewalls, load balancers and debugging', [
 T('Firewalls, load balancers and debugging', 'A layer-by-layer method for "it can\'t connect"', "When something can't connect, guessing wastes hours. In this video, you'll learn a layer by layer method, and how firewalls and load balancers fit in."),
 B('Test one layer at a time', [
   ('Does the name resolve?', 'One: does the name resolve? Use dig.'),
   ('Is the port open from here?', 'Two: can you reach the port from where you are? Use curl dash V or netcat.'),
   ('Is the service listening on the server?', 'Three: on the server, is anything listening? Use S S.'),
   ('Does it answer locally? What do logs say?', 'Four: does it answer locally, and what do the logs say? If it works locally but not from outside, suspect a firewall.'),
 ]),
 B('Refused versus timed out', [
   ('Refused: reached, nothing listening', 'Connection refused means you reached the machine, but nothing is listening on that port.'),
   ('Timed out: packets dropped', 'Connection timed out means packets were silently dropped, usually by a firewall or security group.'),
   ('502 / 504: proxy fine, app not', 'And a five oh two or five oh four means the proxy is fine, but the app behind it is down or slow.'),
 ]),
 C('Firewalls', 'bash', '''
sudo ufw allow 22/tcp     # allow SSH FIRST
sudo ufw allow 80,443/tcp
sudo ufw enable
sudo ufw status verbose''', "On Ubuntu, the simple firewall allows ports by rule. Always allow S S H before enabling it on a remote server, or you'll lock yourself out. In the cloud, security groups do the same job."),
 B('Proxies and load balancers', [
   ('Load balancers spread traffic', 'A load balancer spreads requests across servers.'),
   ('Health checks decide who gets traffic', 'It only sends traffic to targets that pass their health checks.'),
   ('Listen on 0.0.0.0, restrict with firewalls', 'A common bug is an app listening only on one two seven, so the proxy cannot reach it. Listen on all interfaces and restrict access with the firewall instead.'),
 ]),
 R(['Name → port → listening → local → logs', 'Refused ≠ timed out', 'Allow SSH before enabling a firewall'], "To recap: debug layer by layer, read the error type carefully, and remember that firewalls and health checks are the usual suspects."),
]),
])
