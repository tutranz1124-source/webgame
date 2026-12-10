// Recovery mode does not import the renderer, start a run, or open a wallet.
if(new URLSearchParams(location.search).get('archiveRecovery')==='1'){
 await import('./ui/archive-recovery.mjs');
}else{
 await import('./main.mjs');
}
