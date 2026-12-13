"""Read-only engineering acquisition of the vendor's x64 standalone runtime.

Downloads for review only. Never executes, republishes, or accepts terms.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import urllib.parse
import urllib.request

START="https://go.microsoft.com/fwlink/?linkid=2124701"
CDN="msedge.sf.dl.delivery.mp.microsoft.com"
EXPECTED="00e9d4b9a1fc262393234092f4aa5ec565479caed2801d2df01634a7429674eb"
LIMIT=600*1024**2
PREFIX="/filestreamingservice/files/"

def need(ok,message):
    if not ok:raise ValueError(message)

def allowed(url):
    try:
        u=urllib.parse.urlsplit(url)
        if u.scheme!="https" or u.username is not None or u.password is not None or u.port not in (None,443) or u.fragment:
            return False
        if u.hostname=="go.microsoft.com":
            return u.path=="/fwlink/" and urllib.parse.parse_qs(u.query)=={"linkid":["2124701"]}
        return u.hostname==CDN and not u.query and re.fullmatch(PREFIX+r"[a-fA-F0-9-]{36}/MicrosoftEdgeWebView2RuntimeInstallerX64\.exe",u.path,re.I) is not None
    except (ValueError,TypeError):
        return False

class RestrictedRedirect(urllib.request.HTTPRedirectHandler):
    def __init__(self):
        self.chain=[START]
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        need(allowed(newurl) and len(self.chain)<6,"Unexpected vendor redirect")
        self.chain.append(newurl)
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def acquire(output):
    need(not output.exists(),"Refuse to overwrite runtime")
    redirects=RestrictedRedirect()
    opener=urllib.request.build_opener(redirects)
    h=hashlib.sha256();n=0
    try:
        with opener.open(urllib.request.Request(START,headers={"User-Agent":"ManoStudio-offline-build-review/1.0"}),timeout=120) as r:
            final=r.geturl()
            need(allowed(final) and urllib.parse.urlsplit(final).hostname==CDN,"Unexpected final vendor origin")
            length=r.headers.get("Content-Length")
            if length is not None:need(length.isdigit() and 100*1024**2<int(length)<=LIMIT,"Unexpected Content-Length")
            with output.open("xb") as f:
                while True:
                    data=r.read(1024**2)
                    if not data:break
                    n+=len(data);need(n<=LIMIT,"Runtime exceeds size limit")
                    h.update(data);f.write(data)
            need(100*1024**2<n and (length is None or n==int(length)),"Truncated runtime")
        with output.open("rb") as f:need(f.read(2)==b"MZ","Not a PE executable")
        return {"source":START,"redirect_chain":redirects.chain,"final_url":final,"bytes":n,"sha256":h.hexdigest(),
                "matches_guarded_review_runtime":h.hexdigest()==EXPECTED,"executed":False,"publisher_assent":False,"publication_approved":False}
    except BaseException:
        output.unlink(missing_ok=True)
        raise

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--runtime",type=Path,required=True);p.add_argument("--report",type=Path,required=True)
    a=p.parse_args()
    need(not a.report.exists(),"Report already exists")
    q=acquire(a.runtime)
    a.report.write_text(json.dumps(q,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(q,indent=2))

if __name__=="__main__":main()
