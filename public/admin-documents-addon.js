/* CETEP — Ajout manuel de pièces au dossier étudiant (administrateur uniquement). */
(()=>{
 'use strict';
 const MAX=5*1024*1024;
 const TYPES=[['identite','Pièce d’identité'],['nif','Document NIF'],['cin','Document CIN'],['acte_naissance','Acte de naissance'],['photo','Photo'],['diplome','Diplôme'],['certificat','Certificat'],['autre','Autre document']];
 const $=s=>document.querySelector(s);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function request(url,options={}){
  const r=await fetch(url,{credentials:'same-origin',...options,headers:{...(options.headers||{}),...(options.body?{'Content-Type':'application/json'}:{})}});
  let data={};try{data=await r.json()}catch{}
  if(!r.ok)throw new Error(data.error||`Erreur serveur (${r.status})`);
  return data;
 }
 function fileData(file){return new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=()=>reject(new Error('Lecture du fichier impossible.'));fr.readAsDataURL(file)});}
 function formatSize(n){return n<1024*1024?`${Math.ceil(n/1024)} Ko`:`${(n/1024/1024).toFixed(2)} Mo`;}
 async function load(studentId){
  const box=$('#cetepDossierDocumentsList');if(!box)return;
  box.innerHTML='<p>Chargement des documents…</p>';
  try{
   const result=await request(`/api/admin/students/${studentId}/dossier-documents`);
   const docs=result.documents||[];
   box.innerHTML=docs.length?'<div class="table-wrap"><table class="table"><thead><tr><th>Document</th><th>Catégorie</th><th>Taille</th><th>Date</th><th>Actions</th></tr></thead><tbody>'+docs.map(d=>`<tr><td><b>${esc(d.original_name)}</b>${d.note?`<br><small>${esc(d.note)}</small>`:''}</td><td>${esc((TYPES.find(t=>t[0]===d.document_type)||[,d.document_type])[1])}</td><td>${formatSize(Number(d.size_bytes||0))}</td><td>${esc(d.created_at||'')}</td><td><button class="btn secondary" type="button" data-view="${Number(d.id)}">👁️ Consulter</button> <button class="btn danger" type="button" data-delete="${Number(d.id)}">🗑️ Supprimer</button></td></tr>`).join('')+'</tbody></table></div>':'<p>Aucun document ajouté manuellement à ce dossier.</p>';
   box.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>view(studentId,Number(b.dataset.view))));
   box.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>remove(studentId,Number(b.dataset.delete))));
  }catch(e){box.innerHTML=`<p class="error">Impossible de charger les documents : ${esc(e.message)}</p>`;}
 }
 async function view(studentId,docId){
  try{const r=await fetch(`/api/admin/students/${studentId}/dossier-documents/${docId}/file`,{credentials:'same-origin'});if(!r.ok){let j={};try{j=await r.json()}catch{}throw new Error(j.error||'Document inaccessible.')}const blob=await r.blob(),url=URL.createObjectURL(blob),w=window.open(url,'_blank','noopener');if(!w){const a=document.createElement('a');a.href=url;a.download='document-CETEP';a.click();}setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){alert(e.message)}
 }
 async function remove(studentId,docId){
  if(!confirm('Confirmer la suppression de ce document du dossier ? Cette action sera inscrite dans le journal de contrôle.'))return;
  try{await request(`/api/admin/students/${studentId}/dossier-documents/${docId}`,{method:'DELETE'});await load(studentId);}catch(e){alert(e.message)}
 }
 function mount(studentId){
  const body=$('#mb'),title=$('#mt');if(!body||!title||!String(title.textContent||'').toLowerCase().includes('dossier'))return;
  body.querySelector('#cetepDossierDocuments')?.remove();
  const section=document.createElement('section');section.id='cetepDossierDocuments';section.className='card';section.style.cssText='margin-top:22px;border:2px solid #d7e3f2';
  section.innerHTML=`<h2>📎 Documents du dossier</h2><p>Ajoutez des pièces à ce dossier sans modifier les informations, paiements ou notes de l’étudiant. Formats : PDF, JPG, PNG ou WEBP. Maximum 5 Mo par fichier.</p><form id="cetepDossierDocumentForm"><div class="grid"><label>Catégorie<select class="input" name="document_type" required>${TYPES.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join('')}</select></label><label>Choisir le fichier<input class="input" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" required></label></div><label>Note (facultatif)</label><input class="input" name="note" maxlength="500" placeholder="Ex. : Copie reçue le 12 décembre 2026"><div class="row"><button class="btn" type="submit">➕ Ajouter au dossier</button><span id="cetepDossierDocumentStatus" aria-live="polite"></span></div></form><div id="cetepDossierDocumentsList">Chargement…</div>`;
  body.appendChild(section);
  const form=$('#cetepDossierDocumentForm');
  form.addEventListener('submit',async e=>{
   e.preventDefault();const status=$('#cetepDossierDocumentStatus'),file=form.elements.file.files[0];if(!file)return;
   if(file.size>MAX){status.textContent='Fichier twò lou (5 Mo maksimòm).';return;}
   if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)){status.textContent='Format non accepté. Utilisez PDF, JPG, PNG ou WEBP.';return;}
   const button=form.querySelector('button[type="submit"]');button.disabled=true;status.textContent='Enregistrement…';
   try{await request(`/api/admin/students/${studentId}/dossier-documents`,{method:'POST',body:JSON.stringify({document_type:form.elements.document_type.value,original_name:file.name,note:form.elements.note.value,data_url:await fileData(file)})});form.reset();status.textContent='Document ajouté avec succès.';await load(studentId);}catch(err){status.textContent=err.message;}finally{button.disabled=false;}
  });
  load(studentId);
 }
 function install(){
  const original=window.openStudentDossier;
  if(typeof original==='function'&&!original.__cetepDocumentsWrapped){
   const wrapped=async function(studentId,...args){const result=await original.call(this,studentId,...args);setTimeout(()=>mount(Number(studentId)),80);return result;};
   wrapped.__cetepDocumentsWrapped=true;window.openStudentDossier=wrapped;
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
