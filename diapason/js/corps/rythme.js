/* Garder un mouvement fluide : si l'ordinateur peine, l'image se peint un peu moins fine; s'il respire, elle s'affine.
   Un projecteur à 30 images par seconde ne doit pas faire baisser la finesse pour rien : si peindre moins ne change rien, on revient. */
export function rythme(appliquer,q=.8,min=.4){let n=0,s=0,moy=0,etat={q,ips:60},avant=0,vains=0,verrou=0,bon=0,plafond=1;
  const mettre=v=>{v=Math.min(1,Math.max(min,v));if(Math.abs(v-etat.q)<.01)return;etat.q=v;appliquer(v)};
  etat.image=ms=>{if(ms>400){n=s=0;return}s+=ms;n++;if(s<1200)return;moy=s/n;n=s=0;etat.ips=1000/moy;const t=performance.now();if(t<verrou)return;
    if(moy>20.5){bon=0;if(avant&&moy>avant*.93){if(++vains>=2){mettre(etat.q/.64);verrou=t+45000;vains=0;avant=0;return}}else vains=0;avant=moy;plafond=etat.q*.95;mettre(etat.q*.8)}
    else{avant=0;vains=0;if(moy<17.6&&++bon>8){bon=0;if(etat.q*1.12<=plafond||t>(etat.libre||0)){etat.libre=t+90000;mettre(etat.q*1.12)}}}};
  return etat}
