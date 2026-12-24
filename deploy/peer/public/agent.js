const status=document.getElementById('assistant-status');
try{
 const {boot}=await import('./runtime/index.js');
 const base=new URL('./',import.meta.url).href;
 const {engine}=await boot('#agent-app',{originUrl:base,sandboxWorkerUrl:new URL('runtime/sandbox-worker.js',base).href});
 status.textContent=engine.mockLLM?'Unexpected mock mode: stop':engine.publisherFundedLLM?'Connected with publisher funding':'Runtime ready. Optional AI chat sends data only when you connect a provider and chat. The provider settings may be saved in your browser; delete saved settings after use.';
}catch(error){status.textContent='Agent runtime unavailable. The deterministic workbench still functions.';console.error(error);}
