#!/usr/bin/env python3
"""Serve Vispectra on the local network, to open it on a phone.

    python3 tools/serve-lan.py [port]        (default port: 8801)

It prints the address to open on this computer: there, the phone button of
the app shows the QR of that same address. The phone has to be on the same
network (the same Wi-Fi). Hidden files and folders (.git, .claude, ...) are
not served. Stop it with Ctrl + C.

Only for trying it out on the network: it is plain http, so a phone opens
Vispectra but cannot install it (that needs the public HTTPS address).
"""
import functools
import http.server
import os
import socket
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.path.split('?', 1)[0].split('#', 1)[0]
        if any(part.startswith('.') for part in path.split('/') if part):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        # Always the current files while trying things out.
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def lan_address():
    """The address of this computer on the network (no packet is sent)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('192.0.2.1', 9))  # documentation address: only picks the route
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8801
    ip = lan_address()
    server = http.server.ThreadingHTTPServer(('0.0.0.0', port), functools.partial(Handler, directory=ROOT))
    if ip:
        print(f'Vispectra on the network: http://{ip}:{port}/')
        print('Open it on this computer, then the phone button shows its QR.')
    else:
        print(f'Serving on port {port}, but no network address was found (is Wi-Fi on?).')
    print('Same Wi-Fi on the phone. Ctrl + C stops it.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
