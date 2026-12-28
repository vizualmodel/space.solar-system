import type { Plugin } from 'vite';
/** An isolated development document. Never enters the production rollup graph. */
export function spacecraftInspection():Plugin {
  return {name:'development-spacecraft-inspection',apply:'serve',configureServer(server){
    server.middlewares.use(async(req,res,next)=>{
      if(req.url?.split('?')[0]!=='/dev/spacecraft')return next();
      try {
        const html=await server.transformIndexHtml(req.url,'<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Spacecraft inspection</title></head><body><div id="app"></div><script type="module" src="/src/dev/spacecraft-entry.ts"></script></body></html>');
        // All authoring services and external network origins are blocked here.
        // ImageBitmapLoader fetches object URLs for GLB-embedded image bytes.
        // Permit those local blobs while keeping external origins blocked.
        res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: ws://localhost:5173 ws://127.0.0.1:5173; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'");
        res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html');res.end(html);
      }catch(error){next(error as Error);}
    });
  }};
}
