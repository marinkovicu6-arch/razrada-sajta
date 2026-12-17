/* RAZRADA sajt: prijava preko Supabase projekta "razrada". Kljuc ispod je javni (publishable) i sme da stoji na sajtu.
   Registracija salje iste podatke koje ocekuje server: firma, jezik, zemlja. Server sam pravi firmu i probnu licencu. */
(function(){
  var URL='https://czleyhwcvcwhdddtueje.supabase.co',KEY='sb_publishable_-O_0Rpf6-3TaLziDzJShpg_DnmBzC0Z';
  if(!window.supabase||!window.supabase.createClient)return;
  var sb;try{sb=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})}catch(e){return}
  var user=null,subs=[],back=location.origin+'/';
  function emit(ev){subs.forEach(function(f){try{f(ev,user)}catch(e){}})}
  function err(e){var c=(e&&(e.code||''))+' '+(e&&e.message||'');
    if(/invalid_credentials|Invalid login/i.test(c))return 'P5';
    if(/email_not_confirmed|not confirmed/i.test(c))return 'P3';
    if(/weak_password|at least|Password should/i.test(c))return 'P6';
    return 'P10'}
  sb.auth.onAuthStateChange(function(ev,s){user=s&&s.user||null;emit(ev)});
  sb.auth.getSession().then(function(r){user=r&&r.data&&r.data.session&&r.data.session.user||null;emit('INIT')}).catch(function(){});
  window.RZ_AUTH={
    user:function(){return user},
    onChange:function(f){subs.push(f)},
    signIn:function(d){return sb.auth.signInWithPassword({email:d.email,password:d.password}).then(function(r){if(r.error)return{error:err(r.error)};user=r.data&&r.data.user||user;return{}})},
    signUp:function(d){return sb.auth.signUp({email:d.email,password:d.password,options:{emailRedirectTo:back,data:{firma:d.company||'',jezik:d.lang||'en',zemlja:d.country||'',ime:d.name||''}}}).then(function(r){if(r.error)return{error:err(r.error)};if(r.data&&r.data.session){user=r.data.user;return{}}return{message:'P3'}})},
    reset:function(email){return sb.auth.resetPasswordForEmail(email,{redirectTo:back}).then(function(r){return r.error?{error:'P10'}:{message:'P4'}})},
    setPassword:function(p){return sb.auth.updateUser({password:p}).then(function(r){return r.error?{error:err(r.error)}:{message:'P9'}})},
    fn:function(name,body){return sb.auth.getSession().then(function(r){var tk=r&&r.data&&r.data.session&&r.data.session.access_token;if(!tk)return{ok:false,razlog:'nije-prijavljen'};return fetch((window.RZ_FN||(URL+'/functions/v1/'))+name,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tk,apikey:KEY},body:JSON.stringify(body||{})}).then(function(x){return x.json()})})},
    contact:function(d){return sb.rpc('posalji_zahtev_podrsci',{p:{vrsta:'trazim',opis:'[SAJT] '+d.message,mejl:d.email}}).then(function(r){return r.error?{error:'P10'}:(r.data&&r.data.ok?{message:'C5'}:{error:'P10'})})},
    signOut:function(){return sb.auth.signOut().then(function(){user=null;emit('SIGNED_OUT')})}
  };
})();
