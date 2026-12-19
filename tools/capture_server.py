"""Local dev server for the trailer recorder.

Serves the game and accepts the frames / stills / audio that `index.html?trailer`
posts back, so a cinematic can be rendered offline at a fixed frame rate.

    python tools/capture_server.py [out_dir]
    open http://127.0.0.1:8765/index.html?trailer

Then assemble with ffmpeg (see README).
"""
import base64
import http.server
import os
import sys
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'capture'))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_POST(self):
        url = urllib.parse.urlparse(self.path)
        query = urllib.parse.parse_qs(url.query)
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if data.startswith(b'data:'):  # data URL from canvas.toDataURL
            data = base64.b64decode(data.split(b',', 1)[1])
        path = None
        if url.path == '/frame':
            path = os.path.join(OUT, 'frames', '%05d.jpg' % int(query['i'][0]))
        elif url.path == '/still':
            path = os.path.join(OUT, 'stills', os.path.basename(query['name'][0]) + '.jpg')
        elif url.path == '/audio':
            ext = os.path.basename(query.get('ext', ['webm'])[0])
            path = os.path.join(OUT, 'audio.' + ext)
        elif url.path == '/log':
            print(data.decode('utf-8', 'replace'), flush=True)
        if path:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'wb') as f:
                f.write(data)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'ok')

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    print('serving', ROOT, '-> captures in', OUT, flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', 8765), Handler).serve_forever()
