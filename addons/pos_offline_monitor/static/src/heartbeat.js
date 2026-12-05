import { patch } from '@web/core/utils/patch';
import { PosStore } from '@point_of_sale/app/services/pos_store';
patch(PosStore.prototype, {
 async setup(){
  await super.setup(...arguments);
  const beat=async()=>{
   try{
    const response=await fetch('http://127.0.0.1:17861/v1/queue',{signal:AbortSignal.timeout(2500)});
    if(!response.ok)return;
    const counts=await response.json();
    if(typeof counts.pending_receipts==='number')await this.data.call('pos.config','retail_heartbeat',[[this.config.id],counts.pending_receipts]);
   }catch{}
  };
  beat();this.retailMonitorTimer=setInterval(beat,10000);
 },
});
