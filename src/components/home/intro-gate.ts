/**
 * Home intro gate. Decides synchronously, before first paint, whether this device will load the 3D scene,
 * and records it on <html data-hero-intro> ("on" or "off"). Same conditions as hero-scene-lazy.tsx, plus a
 * WebGL check (a software renderer counts as no WebGL): phones, reduced motion, save-data, weak devices
 * and CPU-only WebGL get "off" and never see the overlay.
 * Runs inline in the root layout on a direct load of "/", and from HeroIntro (before paint) when the home
 * page is reached by client-side navigation and this tab has not loaded the scene yet.
 * The attribute is set outside React; <html> has suppressHydrationWarning.
 */
export const INTRO_GATE_SCRIPT =
  "(function(){var d=document.documentElement;try{var w=window,n=navigator,c=n.connection;" +
  "var off=/[?&]h3d/.test(w.location.search)||w.matchMedia('(prefers-reduced-motion: reduce)').matches||" +
  "w.matchMedia('(max-width: 767px)').matches||!!(c&&c.saveData)||(n.hardwareConcurrency||8)<=4||(n.deviceMemory||8)<=4;" +
  "if(!off){var k=document.createElement('canvas'),g=k.getContext('webgl2')||k.getContext('webgl');" +
  "if(!g)off=true;else{var e=g.getExtension('WEBGL_debug_renderer_info'),r=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)||'');" +
  "if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r))off=true;" +
  "var x=g.getExtension('WEBGL_lose_context');if(x)x.loseContext()}}" +
  "d.setAttribute('data-hero-intro',off?'off':'on')}catch(e){d.setAttribute('data-hero-intro','off')}})();";
