/* Meu Mês: login e sincronização pelo mesmo Firebase do Primaker Lab.
   Os dados ficam em users/{uid}/mm_itens/{id} e users/{uid}/mm/config.
   O app salva sempre no aparelho; aqui só espelha na nuvem quando há internet. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentSingleTabManager, collection, doc, onSnapshot, setDoc, getDoc, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const ERROS={
  'auth/invalid-credential':'E-mail ou senha errados.','auth/wrong-password':'E-mail ou senha errados.','auth/user-not-found':'Não existe conta com esse e-mail.',
  'auth/invalid-email':'Esse e-mail não parece certo.','auth/missing-email':'Digite seu e-mail primeiro.','auth/network-request-failed':'Sem internet. Conecte e tente de novo.',
  'auth/too-many-requests':'Muitas tentativas. Espere alguns minutos.','permission-denied':'O Firebase recusou salvar na nuvem (regras do banco).'
};
const msg=e=>ERROS[e?.code]||'Algo deu errado na nuvem.';

function ponte(fs,uid){
  const col=collection(fs,`users/${uid}/mm_itens`),cfg=doc(fs,`users/${uid}/mm/config`),falhou=e=>window.MMApp.erro(msg(e));
  let parar=[];
  return {
    item:i=>setDoc(doc(col,i.id),i).catch(falhou),
    cfg:c=>setDoc(cfg,c).catch(falhou),
    ouvir(fn,erro){
      let itens={},conf=null,sIt=false,sCf=false,temIt=false;
      const envia=()=>{ if(temIt) fn(itens,conf,sIt&&sCf); };
      parar=[
        onSnapshot(col,{includeMetadataChanges:true},s=>{ itens={}; s.docs.forEach(d=>{itens[d.id]=d.data();}); sIt=!s.metadata.fromCache; temIt=true; envia(); },e=>erro(msg(e))),
        onSnapshot(cfg,{includeMetadataChanges:true},s=>{ conf=s.exists()?s.data():null; sCf=!s.metadata.fromCache; envia(); },e=>erro(msg(e)))
      ];
    },
    parar(){ parar.forEach(f=>f()); }
  };
}

{
  // Mesmo nome interno do app antigo: quem já estava com a conta aberta continua conectado.
  const app=initializeApp(window.FIREBASE_CONFIG,'meu-dinheiro');
  const auth=getAuth(app); setPersistence(auth,browserLocalPersistence).catch(()=>{});
  const fs=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentSingleTabManager({forceOwnership:true})}),experimentalForceLongPolling:true});
  let atual=null;
  window.MMFB={
    entrar:(em,se)=>signInWithEmailAndPassword(auth,em,se).then(()=>{},e=>Promise.reject(msg(e))),
    esqueci:em=>sendPasswordResetEmail(auth,em).then(()=>{},e=>Promise.reject(msg(e))),
    sair:()=>signOut(auth),
    // Lê (sem alterar) os lançamentos do antigo Meu Dinheiro.
    antigo:async()=>{ const u=auth.currentUser?.uid; if(!u) throw 'Entre na conta primeiro.';
      try{ const [c,m]=await Promise.all([getDoc(doc(fs,`users/${u}/fin/config`)),getDocs(collection(fs,`users/${u}/fin_meses`))]);
        const meses={}; m.docs.forEach(d=>{meses[d.id]=d.data();}); return {cfg:c.exists()?c.data():null,meses}; }catch(e){ throw msg(e); } }
  };
  onAuthStateChanged(auth,u=>{ atual?.parar(); atual=null; if(u){ atual=ponte(fs,u.uid); window.MMApp.conectar(atual,u.uid,u.email||''); } else window.MMApp.semLogin(); });
}
