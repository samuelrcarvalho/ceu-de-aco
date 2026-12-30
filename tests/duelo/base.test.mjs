import {test} from 'node:test'; import assert from 'node:assert/strict';
import {subirServidor,abreChrome} from './util.mjs';
test('duas abas abrem um canal WebRTC sem internet',async()=>{
  const s=await subirServidor({vars:{ICE_VAZIO:'1'}}), c=await abreChrome();
  try{ const a=await c.aba(s.url+'/404.html'), b=await c.aba(s.url+'/404.html');
    const ini='window.p=new RTCPeerConnection();window.c=p.createDataChannel("x",{negotiated:true,id:0});window.r=[];c.onmessage=e=>r.push(e.data);window.junta=()=>new Promise(k=>{if(p.iceGatheringState==="complete")k(JSON.stringify(p.localDescription));p.onicegatheringstatechange=()=>p.iceGatheringState==="complete"&&k(JSON.stringify(p.localDescription));});0';
    await a.ev(ini); await b.ev(ini);
    const o=await a.ev('p.createOffer().then(d=>p.setLocalDescription(d)).then(junta)');
    const r=await b.ev('p.setRemoteDescription('+o+').then(()=>p.createAnswer()).then(d=>p.setLocalDescription(d)).then(junta)');
    await a.ev('p.setRemoteDescription('+r+').then(()=>0)'); await a.ate('c.readyState==="open"',10000); await a.ev('c.send("oi")'); await b.ate('r[0]==="oi"',5000);
  }finally{ await c.fim(); s.parar(); } });
