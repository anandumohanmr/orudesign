import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, Archive, ArrowDown, ArrowLeft, Bell, Check, CheckCheck, ChevronDown,
  CircleHelp, File, FileText, Film, Image, Info, Lock, LogOut, Menu, MessageCircle,
  Mic, MoreHorizontal, Paperclip, Phone, Plus, Search, Send, Settings, Shield,
  Smile, Star, UserPlus, Users, Video, X, Zap, Hash, Heart, Moon, Sun, Camera,
  Download, Trash2, Ban, UserRound, Headphones, Radio, MessageSquarePlus, MapPin, RotateCw, Type, Clock, ExternalLink, ImagePlus, Palette, Crop
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'

const initials = (name='OruChat') => name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()
const timeLabel = (value) => value ? new Date(value).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) : ''
const dateLabel = (value) => value ? new Date(value).toLocaleDateString([], {month:'short',day:'numeric'}) : ''
const fileIcon = (type='') => type.startsWith('image/') ? Image : type.startsWith('video/') ? Film : FileText

const playNotificationTone = (kind = 'message') => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    context.resume?.().catch(() => {});
    const now = context.currentTime;
    const notes = kind === 'call' ? [660, 880, 660] : [880];
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + index * (kind === 'call' ? 0.24 : 0);
      oscillator.frequency.value = frequency;
      oscillator.type = 'sine';
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (kind === 'call' ? 0.17 : 0.16));
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.19);
    });
    window.setTimeout(() => context.close().catch(() => {}), kind === 'call' ? 1000 : 500);
  } catch (error) {
    console.warn('Notification sound unavailable:', error);
  }
};

function Avatar({name, url, size='md', online=false}) {
  return <div className={`avatar avatar-${size}`}>{url ? <img src={url} alt=""/> : <span>{initials(name)}</span>}{online && <i/>}</div>
}
function AuthScreen({onDone}) {
  const [mode,setMode]=useState('login'), [email,setEmail]=useState(''), [password,setPassword]=useState(''), [name,setName]=useState(''), [username,setUsername]=useState(''), [dob,setDob]=useState(''), [busy,setBusy]=useState(false), [notice,setNotice]=useState('')
  const submit=async e=>{e.preventDefault();setBusy(true);setNotice('')
    try {
      if(mode==='register') {
        const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name,username:username.toLowerCase(),date_of_birth:dob}}})
        if(error) throw error
        if(data.session) onDone(data.session)
        else setNotice('Account created. If email confirmation is enabled in Supabase, confirm your email before signing in.')
      } else {
        let loginEmail=email.trim()
        if(!loginEmail.includes('@')) { const {data,error}=await supabase.rpc('email_for_username',{lookup_username:loginEmail.toLowerCase()}); if(error) throw new Error('Username lookup is not ready. Run the SQL setup and try your email address.'); loginEmail=data }
        const {data,error}=await supabase.auth.signInWithPassword({email:loginEmail,password}); if(error) throw error; onDone(data.session)
      }
    } catch(err){setNotice(err.message||'Something went wrong.')} finally{setBusy(false)}
  }
  return <div className="auth-shell"><div className="auth-glow"/><div className="auth-brand"><div className="brand-mark"><img src="/oruchat-mark.png" alt="OruChat"/></div><span>oru<span>chat</span></span></div><div className="auth-card"><div className="eyebrow">YOUR SPACE. YOUR PEOPLE.</div><h1>{mode==='login'?'Welcome back.':'Create your OruChat.'}</h1><p className="muted">{mode==='login'?'Sign in to pick up where your conversations left off.':'A little closer, wherever life takes you.'}</p>
    <form onSubmit={submit} className="auth-form">{mode==='register'&&<><label>Full name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label><label>Username<input required minLength="3" maxLength="24" pattern="[A-Za-z0-9_]+" value={username} onChange={e=>setUsername(e.target.value)} placeholder="your_username"/></label><label>Date of birth<input required type="date" value={dob} onChange={e=>setDob(e.target.value)}/></label></>}<label>Email or username<input required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label><label>Password<input required minLength="8" type="password" autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label><button className="primary-btn full" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':'Create account'} <ArrowDown size={16}/></button></form>
    {notice&&<div className="notice">{notice}</div>}<div className="auth-switch">{mode==='login'?"New to OruChat? ":'Already have an account? '}<button onClick={()=>{setMode(mode==='login'?'register':'login');setNotice('')}}>{mode==='login'?'Create account':'Sign in'}</button></div><div className="auth-foot"><Lock size={13}/> Email + password · No OTP flow</div><div className="auth-legal"><a href="/TERMS.md" target="_blank">Terms</a><span>·</span><a href="/PRIVACY.md" target="_blank">Privacy</a><span>·</span><a href="https://www.orudesign.in" target="_blank" rel="noreferrer">Oru Design</a></div></div><div className="auth-bottom">PRIVATE CONVERSATIONS. REAL CONNECTIONS.</div></div>
}

function App(){
  const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[loading,setLoading]=useState(true),[profileError,setProfileError]=useState(''),[tab,setTab]=useState('chats'),[chats,setChats]=useState([]),[active,setActive]=useState(null),[messages,setMessages]=useState([]),[friends,setFriends]=useState([]),[requests,setRequests]=useState([]),[people,setPeople]=useState([]),[search,setSearch]=useState(''),[message,setMessage]=useState(''),[sending,setSending]=useState(false),[menuOpen,setMenuOpen]=useState(false),[modal,setModal]=useState(''),[modalValue,setModalValue]=useState(''),[toast,setToast]=useState(''),[dark,setDark]=useState(true),[call,setCall]=useState(null),[mediaStream,setMediaStream]=useState(null),[callStatus,setCallStatus]=useState(''),[cameraFacing,setCameraFacing]=useState('user'),[showMobileChat,setShowMobileChat]=useState(false),[recording,setRecording]=useState(false),[starred,setStarred]=useState([]),[oneTime,setOneTime]=useState(false),[messageExpiry,setMessageExpiry]=useState(''),[imageToSend,setImageToSend]=useState(null)
  const messagesEnd=useRef(null),fileInput=useRef(null),videoRef=useRef(null),localStream=useRef(null),pcRef=useRef(null),channelRef=useRef(null),callChannelsRef=useRef({}),callChannelStatusRef=useRef({}),pendingIceCandidates=useRef([]),mediaRecorder=useRef(null),chunks=useRef([])
  const me=profile?.id
  const notify=useCallback(t=>{setToast(t);setTimeout(()=>setToast(''),3200)},[])

  const uploadAvatar=async file=>{
    if(!file)return null
    if(!file.type.startsWith('image/')){notify('Please choose an image');return null}
    if(file.size>8*1024*1024){notify('Profile image must be under 8 MB');return null}
    const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg'
    const path=`${me}/${crypto.randomUUID()}.${ext}`
    const {error}=await supabase.storage.from('profile-media').upload(path,file,{upsert:true,contentType:file.type})
    if(error){notify(`Avatar upload: ${error.message}`);return null}
    const {data}=supabase.storage.from('profile-media').getPublicUrl(path)
    return data.publicUrl
  }
  const publishStory=async({file,text,style,kind})=>{
    if(!file&&!text.trim()){notify('Add a photo, video or text to your story');return}
    let mediaPath=''
    if(file){
      if(kind==='image'){
        const filterCss=STORY_FILTERS.find(([label])=>label===style?.filter)?.[1]||'none'
        file=await prepareStoryImage(file,filterCss,style?.rotate||0,style?.zoom||1)
      }
      if(file.size>50*1024*1024){notify('Story video/image must be under 50 MB');return}
      const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_')
      mediaPath=`${me}/${crypto.randomUUID()}-${safe}`
      const {error}=await supabase.storage.from('story-media').upload(mediaPath,file,{contentType:file.type})
      if(error){notify(`Story upload: ${error.message}`);return}
    }
    const {error}=await supabase.from('stories').insert({
      user_id:me,media_path:mediaPath,caption:text.trim()||null,
      story_type:kind|| (file?.type.startsWith('video/')?'video':file?'image':'text'),
      text_content:text.trim()||null,style_data:style||{},expires_at:new Date(Date.now()+24*60*60*1000).toISOString()
    })
    if(error){notify(`Could not publish story: ${error.message}`);return}
    notify('Your story has been published')
    setModal('')
    setTab('stories')
  }
  const shareLocation=()=>{
    if(!active){notify('Open a conversation first');return}
    if(profile?.location_visibility==='nobody'){notify('Your privacy settings currently prevent location sharing');return}
    if(!navigator.geolocation){notify('Location sharing is not supported by this browser');return}
    navigator.geolocation.getCurrentPosition(async pos=>{
      const {latitude,longitude}=pos.coords
      const body=`My location: https://www.google.com/maps?q=${latitude},${longitude}`
      const {error}=await supabase.from('messages').insert({conversation_id:active.id,sender_id:me,body,message_type:'text'})
      if(error)notify(error.message);else{setMessages(old=>[...old,{id:crypto.randomUUID(),conversation_id:active.id,sender_id:me,body,created_at:new Date().toISOString()}]);loadChats();notify('Location shared in this chat')}
    },err=>notify(err.message||'Location permission was not granted'),{enableHighAccuracy:true,timeout:12000})
  }

  useEffect(()=>{if(!isSupabaseConfigured){setLoading(false);return}supabase.auth.getSession().then(({data})=>{setSession(data.session);if(!data.session)setLoading(false)});const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{setSession(s);if(!s){setProfile(null);setLoading(false)}});return()=>subscription.unsubscribe()},[])
  const loadProfile=useCallback(async()=>{
    if(!session?.user)return
    setLoading(true);setProfileError('')
    try {
      const user=session.user
      let {data,error}=await supabase.from('profiles').select('*').eq('id',user.id).maybeSingle()
      if(error) throw new Error(`Could not read your profile: ${error.message}`)
      if(!data){
        const meta=user.user_metadata||{}
        let username=(meta.username||user.email?.split('@')[0]||'user').toLowerCase().replace(/[^a-z0-9_]/g,'_').slice(0,24)
        if(username.length<3) username=`user_${user.id.slice(0,8)}`
        const payload={id:user.id,full_name:meta.full_name||user.email?.split('@')[0]||'OruChat User',username}
        const created=await supabase.from('profiles').upsert(payload,{onConflict:'id'}).select('*').single()
        if(created.error) throw new Error(`Could not create your profile: ${created.error.message}. Check that supabase/schema.sql was run successfully.`)
        data=created.data
      }
      if(!data) throw new Error('Supabase did not return a profile. Check the profiles table and its RLS policies.')
      setProfile(data)
    } catch(err) {
      console.error('[OruChat profile]',err)
      setProfileError(err.message||'Unable to load your profile.')
    } finally { setLoading(false) }
  },[session])
  useEffect(()=>{if(session)loadProfile()},[session,loadProfile])
  const loadChats=useCallback(async()=>{if(!me)return;const {data:members,error}=await supabase.from('conversation_members').select('conversation_id,role,last_read_at,conversations(id,type,name,created_at)').eq('user_id',me);if(error){notify(error.message);return}const ids=(members||[]).map(m=>m.conversation_id);if(!ids.length){setChats([]);return}const [memberRes,msgRes]=await Promise.all([supabase.from('conversation_members').select('conversation_id,user_id,profiles(id,full_name,username,avatar_url,is_online,last_seen,avatar_visibility,online_visibility,last_seen_visibility,status_visibility)').in('conversation_id',ids),supabase.from('messages').select('*').in('conversation_id',ids).order('created_at',{ascending:false}).limit(100)]);const list=(members||[]).map(m=>{const conv=m.conversations;const participants=(memberRes.data||[]).filter(x=>x.conversation_id===m.conversation_id);const other=participants.find(x=>x.user_id!==me)?.profiles;const last=(msgRes.data||[]).find(x=>x.conversation_id===m.conversation_id);return {...conv,role:m.role,participants,other,lastMessage:last}}).sort((a,b)=>new Date(b.lastMessage?.created_at||b.created_at)-new Date(a.lastMessage?.created_at||a.created_at));setChats(list);setActive(current=>current?(list.find(x=>x.id===current.id)||current):current)} ,[me,notify])
  const loadFriends=useCallback(async()=>{if(!me)return;const {data}=await supabase.from('friend_requests').select('*,sender:profiles!friend_requests_sender_id_fkey(id,full_name,username,avatar_url),receiver:profiles!friend_requests_receiver_id_fkey(id,full_name,username,avatar_url)').or(`sender_id.eq.${me},receiver_id.eq.${me}`).order('created_at',{ascending:false});const rows=data||[];setFriends(rows.filter(x=>x.status==='accepted'));setRequests(rows.filter(x=>x.status==='pending'&&x.receiver_id===me))},[me])
  
  // Presence and message subscriptions
  useEffect(() => {
    if (!me) return;

    loadChats();
    loadFriends();

    const presence = supabase.channel('presence:oruchat', {
      config: { presence: { key: me } }
    });

    presence
      .on('presence', { event: 'sync' }, () => {})
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          await presence.track({
            user_id: me,
            online_at: new Date().toISOString()
          });

          await supabase.from('profiles').update({
            is_online: true,
            last_seen: new Date().toISOString()
          }).eq('id', me);
        }
      });

    const msgSub = supabase.channel(`messages:${me}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages'
      }, payload => {
        if (payload.new.sender_id !== me) {
          playNotificationTone('message');
          loadChats();

          if (
            document.hidden &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification('New OruChat message', {
              body: payload.new.body || 'Sent an attachment'
            });
          }
        }
      })
      .subscribe();

    return () => {
      presence.unsubscribe();
      msgSub.unsubscribe();

      supabase.from('profiles').update({
        is_online: false,
        last_seen: new Date().toISOString()
      }).eq('id', me);
    };
  }, [me, loadChats, loadFriends]);


  // Separate call channel subscriptions
  useEffect(() => {
    if (!me) return;

    const callSubs = [];
    const nextChannels = {};
    const nextStatuses = {};
    callChannelStatusRef.current = nextStatuses;

    friends.forEach(friend => {
      const peer = friend.sender_id === me ? friend.receiver : friend.sender;
      if (!peer?.id) return;

      const topic = `call:${[me, peer.id].sort().join(':')}`;
      const ch = supabase.channel(topic, {
        config: { private: true, broadcast: { self: false } }
      });

      ch.on('broadcast', { event: 'signal' }, async ({ payload }) => {
        if (!payload || payload.to !== me) return;

        if (payload.kind === 'offer') {
          window.__oruOffer = payload.offer;
          window.__oruCaller = payload.from;
          pendingIceCandidates.current = [];
          setCall({ type: payload.callType, peer, initiator: false, incoming: true });
          setCallStatus('Incoming call');
          playNotificationTone('call');
        } else if (payload.kind === 'answer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(payload.answer);
          for (const candidate of pendingIceCandidates.current) {
            try {
              await pcRef.current.addIceCandidate(candidate);
            } catch (error) {
              console.error('Queued ICE error:', error);
            }
          }
          pendingIceCandidates.current = [];
          setCallStatus('Connecting...');
        } else if (payload.kind === 'candidate') {
          if (pcRef.current?.remoteDescription) {
            try {
              await pcRef.current.addIceCandidate(payload.candidate);
            } catch (error) {
              console.error('ICE candidate error:', error);
            }
          } else {
            pendingIceCandidates.current.push(payload.candidate);
          }
        } else if (payload.kind === 'end') {
          endCall(false);
        }
      });

      ch.subscribe((status, error) => {
        nextStatuses[peer.id] = status;
        console.log('ORUCHAT CALL CHANNEL:', { topic, peerId: peer.id, myId: me, status, error });
      });

      nextChannels[peer.id] = ch;
      callSubs.push(ch);
    });

    callChannelsRef.current = nextChannels;
    callChannelStatusRef.current = nextStatuses;

    return () => {
      callSubs.forEach(ch => ch.unsubscribe());
      callChannelsRef.current = {};
      callChannelStatusRef.current = {};
    };
  }, [me, friends]);

  const loadMessages=useCallback(async conv=>{if(!conv||!me)return;const {data,error}=await supabase.from('messages').select('*').eq('conversation_id',conv.id).order('created_at',{ascending:true}).limit(300);if(error){notify(error.message);return}setMessages((data||[]).filter(m=>!m.expires_at||new Date(m.expires_at)>new Date()));const {data:starRows}=await supabase.from('message_stars').select('message_id').eq('user_id',me);setStarred((starRows||[]).map(x=>x.message_id));await supabase.from('conversation_members').update({last_read_at:new Date().toISOString()}).eq('conversation_id',conv.id).eq('user_id',me)},[me,notify])
  useEffect(()=>{if(active){loadMessages(active);const sub=supabase.channel(`conversation:${active.id}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${active.id}`},p=>setMessages(old=>old.some(m=>m.id===p.new.id)?old:[...old,p.new])).subscribe();return()=>sub.unsubscribe()}else setMessages([])},[active?.id,loadMessages])
  useEffect(()=>{messagesEnd.current?.scrollIntoView({behavior:'smooth'})},[messages])
  const openChat=async chat=>{setActive(chat);setShowMobileChat(true);setTab('chats')}
  const sendMessage=async(e)=>{e?.preventDefault();if(!message.trim()||!active||sending)return;setSending(true);const body=message.trim();setMessage('');const ttl=oneTime?60:(messageExpiry?Number(messageExpiry):null);const expires_at=ttl?new Date(Date.now()+ttl*1000).toISOString():null;const {error}=await supabase.from('messages').insert({conversation_id:active.id,sender_id:me,body,message_type:'text',expires_at});if(error){setMessage(body);notify(error.message)}else {loadChats();setOneTime(false);setMessageExpiry('')}setSending(false)}
  const startDirect=async person=>{const {data,error}=await supabase.rpc('create_direct_conversation',{other_user:person.id});if(error){notify(error.message);return}await loadChats();const {data:conv}=await supabase.from('conversations').select('*').eq('id',data).single();const {data:members}=await supabase.from('conversation_members').select('conversation_id,user_id,profiles(id,full_name,username,avatar_url,is_online)').eq('conversation_id',data);const c={...conv,participants:members||[],other:person};setActive(c);setShowMobileChat(true);setTab('chats');setModal('')}
  const searchPeople=async()=>{if(!modalValue.trim())return;const q=modalValue.trim().replace(/^@/,'').toLowerCase();const {data,error}=await supabase.from('profiles').select('id,full_name,username,avatar_url,is_online,avatar_visibility,online_visibility,last_seen_visibility').neq('id',me).or(`username.ilike.%${q}%,full_name.ilike.%${q}%`).limit(20);if(error){notify(error.message);return}setPeople(data||[])}
  const addFriend=async person=>{const {error}=await supabase.from('friend_requests').insert({sender_id:me,receiver_id:person.id});if(error)notify(error.code==='23505'?'Request already exists.':error.message);else notify('Friend request sent');loadFriends()}
  const respondRequest=async(req,accepted)=>{const {error}=await supabase.from('friend_requests').update({status:accepted?'accepted':'declined'}).eq('id',req.id);if(error)notify(error.message);else{notify(accepted?'Friend added':'Request declined');loadFriends()}}
  const createGroup=async()=>{const name=modalValue.trim();if(!name)return;const {data,error}=await supabase.from('conversations').insert({type:'group',name,created_by:me}).select().single();if(error){notify(error.message);return}const {error:memberError}=await supabase.from('conversation_members').insert({conversation_id:data.id,user_id:me,role:'admin'});if(memberError){notify(memberError.message);return}await loadChats();setActive({...data,participants:[]});setShowMobileChat(true);setModal('');setModalValue('')}
  const uploadFile=async file=>{if(!file||!active)return;if(file.size>25*1024*1024){notify('Maximum upload size is 25 MB');return}const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${active.id}/${crypto.randomUUID()}-${safe}`;const {error:upErr}=await supabase.storage.from('chat-media').upload(path,file,{contentType:file.type||'application/octet-stream'});if(upErr){notify(upErr.message);return}const {error}=await supabase.from('messages').insert({conversation_id:active.id,sender_id:me,body:file.name,message_type:file.type.startsWith('image/')?'image':file.type.startsWith('video/')?'video':file.type.startsWith('audio/')?'audio':'file',file_path:path,file_name:file.name});if(error)notify(error.message);else loadChats()}
  const getFileUrl=async path=>{const {data,error}=await supabase.storage.from('chat-media').createSignedUrl(path,3600);if(error){notify(error.message);return null}return data.signedUrl}
  const toggleStar=async msg=>{const exists=starred.includes(msg.id);if(exists){await supabase.from('message_stars').delete().eq('message_id',msg.id).eq('user_id',me);setStarred(s=>s.filter(x=>x!==msg.id))}else{const {error}=await supabase.from('message_stars').insert({message_id:msg.id,user_id:me});if(error){notify(error.message);return}setStarred(s=>[...s,msg.id])}}
  const requestNotifications=async()=>{if(!('Notification'in window)){notify('Notifications are not supported in this browser');return}const p=await Notification.requestPermission();notify(p==='granted'?'Notifications enabled':'Notification permission not granted')}
  const startRecording=async()=>{try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const rec=new MediaRecorder(stream);mediaRecorder.current=rec;chunks.current=[];rec.ondataavailable=e=>chunks.current.push(e.data);rec.onstop=async()=>{const blob=new Blob(chunks.current,{type:rec.mimeType||'audio/webm'});const f=new File([blob],`voice-${Date.now()}.webm`,{type:blob.type});await uploadFile(f);stream.getTracks().forEach(t=>t.stop());setRecording(false)};rec.start();setRecording(true)}catch{notify('Microphone permission is required')}}
  const waitForCallChannel = async peerId => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const status = callChannelStatusRef.current[peerId];
      const channel = callChannelsRef.current[peerId];
      if (channel && status === 'SUBSCRIBED') return channel;
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        throw new Error(`Call channel is ${status}. Please refresh and try again.`);
      }
      await new Promise(resolve => window.setTimeout(resolve, 250));
    }
    throw new Error('Call channel is not ready yet. Please try again in a moment.');
  };

  const attachRemoteTrack = event => {
    const stream = event.streams?.[0];
    if (!stream) return;
    const video = document.getElementById('remote-video');
    const audio = document.getElementById('remote-audio');
    const mediaElement = video || audio;
    if (mediaElement) {
      mediaElement.srcObject = stream;
      mediaElement.play?.().catch(error => console.warn('Remote media autoplay:', error));
    }
  };

  const createPeerConnection = peerId => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    pc.ontrack = attachRemoteTrack;
    pc.onconnectionstatechange = () => {
      console.log('CALL CONNECTION:', pc.connectionState);
      if (pc.connectionState === 'connected') setCallStatus('Connected');
      else if (pc.connectionState === 'failed') setCallStatus('Connection failed — TURN server may be required');
      else if (pc.connectionState === 'disconnected') setCallStatus('Reconnecting...');
    };
    pc.oniceconnectionstatechange = () => {
      console.log('CALL ICE STATE:', pc.iceConnectionState);
    };
    pc.onicecandidate = async event => {
      if (!event.candidate) return;
      if (!peerId) return;
      try {
        const channel = await waitForCallChannel(peerId);
        await channel.send({
          type: 'broadcast',
          event: 'signal',
          payload: { from: me, to: peerId, kind: 'candidate', candidate: event.candidate }
        });
      } catch (error) {
        console.error('Could not send ICE candidate:', error);
      }
    };
    return pc;
  };

  const startCall = async type => {
    if (!active || active.type === 'group') {
      notify('One-to-one calls are enabled in this build. Group calling needs a media server.');
      return;
    }
    const peer = active.participants?.find(p => p.user_id !== me)?.profiles || active.other;
    if (!peer?.id) {
      notify('Friend is not available for calling');
      return;
    }

    try {
      pendingIceCandidates.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video' ? { facingMode: { ideal: cameraFacing } } : false
      });
      localStream.current = stream;
      setMediaStream(stream);
      setCall({ type, peer, initiator: true });
      setCallStatus('Calling...');

      const pc = createPeerConnection(peer.id);
      pcRef.current = pc;
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const channel = await waitForCallChannel(peer.id);
      const result = await channel.send({
        type: 'broadcast',
        event: 'signal',
        payload: { from: me, to: peer.id, kind: 'offer', offer, callType: type }
      });
      if (result !== 'ok') console.warn('Call offer send result:', result);
      notify(`${type === 'video' ? 'Video' : 'Voice'} call started`);
    } catch (error) {
      console.error('Start call error:', error);
      notify(error.message || 'Unable to start call');
      pcRef.current?.close();
      pcRef.current = null;
      localStream.current?.getTracks().forEach(track => track.stop());
      localStream.current = null;
      setMediaStream(null);
      setCall(null);
    }
  };

  const answerCall = async () => {
    try {
      const offer = window.__oruOffer;
      if (!offer || !call?.peer?.id) return;
      setCall(current => current ? { ...current, incoming: false } : current);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.type === 'video' ? { facingMode: { ideal: cameraFacing } } : false
      });
      localStream.current = stream;
      setMediaStream(stream);

      const pc = createPeerConnection(call.peer.id);
      pcRef.current = pc;
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      await pc.setRemoteDescription(offer);
      for (const candidate of pendingIceCandidates.current) {
        try {
          await pc.addIceCandidate(candidate);
        } catch (error) {
          console.error('Queued ICE error:', error);
        }
      }
      pendingIceCandidates.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const channel = await waitForCallChannel(call.peer.id);
      const result = await channel.send({
        type: 'broadcast',
        event: 'signal',
        payload: {
          from: me,
          to: window.__oruCaller || call.peer.id,
          kind: 'answer',
          answer
        }
      });
      if (result !== 'ok') console.warn('Call answer send result:', result);
      setCallStatus('Connecting...');
    } catch (error) {
      console.error('Answer call error:', error);
      notify(error.message || 'Unable to answer call');
    }
  };

  const switchCamera = async () => {
    try {
      if (call?.type !== 'video' || !localStream.current || !pcRef.current) return;
      const nextFacing = cameraFacing === 'user' ? 'environment' : 'user';
      const replacementStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: nextFacing } },
        audio: false
      });
      const newTrack = replacementStream.getVideoTracks()[0];
      if (!newTrack) throw new Error('Selected camera is unavailable');

      const sender = pcRef.current.getSenders().find(item => item.track?.kind === 'video');
      if (!sender) throw new Error('Video sender is not available');

      await sender.replaceTrack(newTrack);
      const oldTrack = localStream.current.getVideoTracks()[0];
      if (oldTrack) {
        localStream.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStream.current.addTrack(newTrack);
      setCameraFacing(nextFacing);
      setMediaStream(localStream.current);
    } catch (error) {
      console.error('Camera switch error:', error);
      notify(error.message || 'Could not switch camera. Check camera permissions.');
    }
  };

  const endCall = async (signal = true) => {
    const peerId = call?.peer?.id;
    if (signal && peerId) {
      try {
        const channel = await waitForCallChannel(peerId);
        await channel.send({
          type: 'broadcast',
          event: 'signal',
          payload: { from: me, to: peerId, kind: 'end' }
        });
      } catch (error) {
        console.warn('Could not send call end signal:', error);
      }
    }
    pcRef.current?.close();
    localStream.current?.getTracks().forEach(track => track.stop());
    channelRef.current?.unsubscribe();
    pcRef.current = null;
    localStream.current = null;
    pendingIceCandidates.current = [];
    setMediaStream(null);
    setCall(null);
    setCallStatus('');
    setCameraFacing('user');
    window.__oruOffer = null;
    window.__oruCaller = null;
  };

  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
      videoRef.current.play?.().catch(() => {});
    }
  }, [mediaStream, call]);

  const canSeePeer=(person,key)=>{if(!person)return false;const v=person[key]||'contacts';if(v==='public')return true;if(v==='nobody')return false;if(v==='contacts')return friends.some(f=>(f.sender_id===me?f.receiver_id:f.sender_id)===person.id);if(v==='chats')return chats.some(c=>c.participants?.some(p=>p.user_id===person.id));return false}
  const filteredChats=useMemo(()=>chats.filter(c=>(c.other?.full_name||c.name||'').toLowerCase().includes(search.toLowerCase())||(c.other?.username||'').toLowerCase().includes(search.toLowerCase())),[chats,search])
  if(!isSupabaseConfigured)return <div className="setup-screen"><div className="brand-mark"><img src="/oruchat-mark.png" alt="OruChat"/></div><h1>OruChat needs its backend.</h1><p>Add your Supabase project URL and publishable key to <code>.env</code>, then run the SQL setup included in this project.</p><div className="setup-steps"><span>01 · Create a free Supabase project</span><span>02 · Run supabase/schema.sql</span><span>03 · Copy credentials into .env</span><span>04 · Run npm install && npm run dev</span></div><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase dashboard ↗</a></div>
  if(loading)return <div className="loading-screen"><div className="brand-mark"><img src="/oruchat-mark.png" alt="OruChat"/></div><span>Opening your space…</span></div>
  if(!session)return <AuthScreen onDone={setSession}/>
  if(!profile)return <div className="loading-screen"><div className="brand-mark"><img src="/oruchat-mark.png" alt="OruChat"/></div><h2>{profileError?'Your profile could not be loaded':'Preparing your profile…'}</h2>{profileError&&<><p style={{maxWidth:520,textAlign:'center',lineHeight:1.6}}>{profileError}</p><button className="primary-btn" onClick={loadProfile}>Try again</button><button className="outline-btn" onClick={()=>supabase.auth.signOut()}>Sign out</button></>}</div>
  const title=active?.type==='group'?active.name:(active?.other?.full_name||active?.participants?.find(p=>p.user_id!==me)?.profiles?.full_name||'Conversation')
  const peer=active?.other||active?.participants?.find(p=>p.user_id!==me)?.profiles
  const peerStatusLabel=active?.type==='group' ? `${active.participants?.length||1} members` : (peer?.is_online&&canSeePeer(peer,'online_visibility') ? 'Online' : (peer?.last_seen&&canSeePeer(peer,'last_seen_visibility') ? `Last seen ${timeLabel(peer.last_seen)}` : `@${peer?.username||'friend'}`))
  return <div className={`app-shell ${dark?'':'light'} ${showMobileChat?'mobile-chat-open':''}`}>
    <aside className="rail"><div className="rail-logo"><img className="oruchat-mark" src="/oruchat-mark.png" alt="OruChat"/></div><nav>{[[MessageCircle,'chats','Chats'],[Users,'friends','Friends'],[Activity,'calls','Calls'],[Radio,'stories','Stories'],[Hash,'channels','Channels']].map(([Icon,id,label])=><button key={id} className={tab===id?'selected':''} onClick={()=>{setTab(id);setShowMobileChat(false)}} title={label}><Icon size={20}/>{id==='friends'&&requests.length>0&&<i className="rail-dot"/>}</button>)}</nav><div className="rail-bottom"><button onClick={()=>setModal('settings')} title="Settings"><Settings size={19}/></button><button onClick={()=>supabase.auth.signOut()} title="Sign out"><LogOut size={19}/></button><Avatar name={profile.full_name} url={profile.avatar_url} size="sm"/></div></aside>
    <aside className="sidebar"><div className="sidebar-top"><div><div className="eyebrow">YOUR PRIVATE SPACE</div><h1>Messages <span className="count-pill">{chats.length}</span></h1></div><button className="icon-btn accent" onClick={()=>setModal('newchat')} title="New chat"><Plus size={19}/></button></div><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search conversations"/><kbd>⌘ K</kbd></div><div className="quick-filters"><button className={tab==='chats'?'active':''} onClick={()=>setTab('chats')}>All chats</button><button onClick={()=>setTab('friends')}>Friends</button><button onClick={()=>setModal('newgroup')}><Plus size={14}/></button></div>
      {tab==='chats'&&<div className="conversation-list">{filteredChats.length?filteredChats.map(c=><button key={c.id} className={`conversation ${active?.id===c.id?'active':''}`} onClick={()=>openChat(c)}><Avatar name={c.type==='group'?c.name:c.other?.full_name} url={canSeePeer(c.other,'avatar_visibility')?c.other?.avatar_url:null} online={c.other?.is_online&&canSeePeer(c.other,'online_visibility')}/><div className="conversation-copy"><div className="conversation-line"><strong>{c.type==='group'?c.name:c.other?.full_name||'Unknown user'}</strong><time>{timeLabel(c.lastMessage?.created_at||c.created_at)}</time></div><div className="conversation-line"><span>{c.lastMessage?.body||'Start a conversation'}</span>{c.lastMessage?.sender_id===me&&<CheckCheck size={14} className="read-icon"/>}</div></div></button>):<div className="empty-list"><div className="empty-icon"><MessageCircle/></div><strong>No conversations yet</strong><span>Find a friend and say hello.</span><button onClick={()=>setModal('newchat')}>Start a chat</button></div>}</div>}
      {tab==='friends'&&<div className="conversation-list">{friends.map(f=>{const p=f.sender_id===me?f.receiver:f.sender;return <button className="conversation" key={f.id} onClick={()=>startDirect(p)}><Avatar name={p.full_name} url={p.avatar_url}/><div className="conversation-copy"><strong>{p.full_name}</strong><span>@{p.username}</span></div><MessageCircle size={16}/></button>})}{requests.map(r=><div className="request-row" key={r.id}><Avatar name={r.sender.full_name}/><div><b>{r.sender.full_name}</b><small>Wants to connect</small><div className="request-actions"><button onClick={()=>respondRequest(r,true)}>Accept</button><button onClick={()=>respondRequest(r,false)}>Decline</button></div></div></div>)}{!friends.length&&!requests.length&&<div className="empty-list">No friends yet.<button onClick={()=>setModal('newchat')}>Find people</button></div>}</div>}
      {tab==='calls'&&<div className="feature-panel"><div className="feature-icon"><Phone/></div><h3>Call history</h3><p>Recent calls will appear here as call logging is configured.</p><button onClick={()=>setModal('newchat')}>Find a friend</button></div>}
      {tab==='stories'&&<StoryFeed me={me} friendIds={friends.map(f=>f.sender_id===me?f.receiver_id:f.sender_id)} chatIds={chats.flatMap(c=>(c.participants||[]).map(p=>p.user_id))} onCreate={()=>setModal('story')} notify={notify}/>}
      {tab==='channels'&&<div className="feature-panel"><div className="feature-icon"><Hash/></div><h3>Channels</h3><p>Follow updates from creators and communities. Channel publishing is planned next.</p><button onClick={()=>notify('Channels module is in the next release')}>Explore channels</button></div>}
      <div className="sidebar-footer"><div className="secure-note"><Shield size={14}/><span>Your conversations stay yours.</span></div><span><a href="https://www.orudesign.in" target="_blank" rel="noreferrer">ORUCHAT · BY ORU DESIGN</a></span></div>
    </aside>
    <main className="chat-area">{active?<><header className="chat-header"><button className="icon-btn back-mobile" onClick={()=>setShowMobileChat(false)}><ArrowLeft/></button><Avatar name={title} url={canSeePeer(peer,'avatar_visibility')?peer?.avatar_url:null} online={peer?.is_online&&canSeePeer(peer,'online_visibility')}/><div className="chat-heading"><strong>{title}</strong><span>{peerStatusLabel}</span></div><div className="header-actions"><button className="icon-btn" onClick={()=>startCall('audio')} title="Voice call"><Phone size={19}/></button><button className="icon-btn" onClick={()=>startCall('video')} title="Video call"><Video size={20}/></button><button className="icon-btn" onClick={()=>setModal('chatinfo')} title="Chat info"><MoreHorizontal size={20}/></button></div></header><div className="chat-wallpaper"><div className="date-divider"><span>TODAY</span></div>{messages.filter(m=>!m.expires_at||new Date(m.expires_at)>new Date()).map(m=><div className={`message-row ${m.sender_id===me?'mine':''}`} key={m.id}><div className="message-bubble">{['image','video','file','audio'].includes(m.message_type)?<Attachment message={m} getFileUrl={getFileUrl}/>:<p>{m.body}</p>}<div className="message-meta"><time>{timeLabel(m.created_at)}</time>{m.sender_id===me&&<CheckCheck size={13}/>}<button onClick={()=>toggleStar(m)} title="Star message"><Star size={12} fill={starred.includes(m.id)?'currentColor':'none'}/></button></div></div></div>)}<div ref={messagesEnd}/>{messages.length===0&&<div className="chat-empty"><div className="empty-icon"><Heart/></div><h3>Say hello to {title.split(' ')[0]}.</h3><p>This is the beginning of your conversation.</p></div>}</div><form className="composer" onSubmit={sendMessage}><button type="button" className="icon-btn attach" onClick={()=>fileInput.current?.click()} title="Attach file"><Paperclip size={20}/></button><input ref={fileInput} type="file" hidden accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt" onChange={e=>{const f=e.target.files?.[0];if(f?.type.startsWith('image/')){setImageToSend(f);setModal('imagefilter')}else uploadFile(f);e.target.value=''}}/><button type="button" className="icon-btn" onClick={()=>setMessage(m=>m+' 😊')} title="Emoji"><Smile size={20}/></button><input className="message-input" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Write a message…"/><button type="button" className="icon-btn" onClick={shareLocation} title="Share current location"><MapPin size={18}/></button><button type="button" className={`icon-btn ${recording?'recording':''}`} onClick={()=>recording?mediaRecorder.current?.stop():startRecording()} title="Voice message"><Mic size={19}/></button><label className="one-time-toggle" title="Message expires automatically"><input type="checkbox" checked={oneTime} onChange={e=>{setOneTime(e.target.checked);if(e.target.checked)setMessageExpiry('60')}}/> <span>1×</span></label><select className="expiry-select" value={messageExpiry} onChange={e=>{setMessageExpiry(e.target.value);setOneTime(e.target.value==='60')}} title="Disappearing message timer"><option value="">No timer</option><option value="60">1 minute</option><option value="3600">1 hour</option><option value="86400">24 hours</option><option value="2592000">1 month</option></select><button className="send-btn" disabled={!message.trim()||sending}><Send size={18}/></button></form></>:<div className="welcome-panel"><div className="welcome-orbit orbit-one"/><div className="welcome-orbit orbit-two"/><div className="welcome-mark"><MessageCircle size={40}/><span/></div><div className="eyebrow">A LITTLE CLOSER</div><h2>Good conversations<br/><em>start here.</em></h2><p>Choose a conversation or find a friend to start connecting.</p><button className="primary-btn" onClick={()=>setModal('newchat')}><UserPlus size={17}/> Find people</button><div className="welcome-foot"><Lock size={13}/> Made for your people, not the noise.</div></div>}</main>
    <aside className="right-panel"><div className="right-top"><span>YOUR PROFILE</span><button className="icon-btn" onClick={()=>setModal('settings')}><Settings size={18}/></button></div><div className="profile-card"><Avatar name={profile.full_name} url={profile.avatar_url} size="xl" online/><h3>{profile.full_name}</h3><span>@{profile.username}</span><p>{profile.mood||'Making room for good conversations.'}</p><button className="outline-btn" onClick={()=>setModal('profile')}>Edit profile</button></div><div className="right-divider"/><div className="right-section"><div className="section-title">QUICK ACCESS <button onClick={()=>setModal('newchat')}>＋</button></div><button className="quick-link" onClick={()=>setTab('friends')}><Users size={17}/><span>Friends</span><b>{friends.length}</b></button><button className="quick-link" onClick={()=>setTab('calls')}><Phone size={17}/><span>Calls</span></button><button className="quick-link" onClick={()=>setModal('starred')}><Star size={17}/><span>Starred messages</span></button><button className="quick-link" onClick={requestNotifications}><Bell size={17}/><span>Notifications</span></button></div><div className="right-bottom"><div className="encryption-note"><Shield size={16}/><div><b>Privacy matters</b><span>Use trusted devices and keep your password private.</span></div></div><button className="theme-toggle" onClick={()=>setDark(d=>!d)}>{dark?<Sun size={16}/>:<Moon size={16}/>} Switch to {dark?'light':'dark'} mode</button></div></aside>
    {modal&&<div className="modal-backdrop" onClick={()=>setModal('')}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{({newchat:'Find people',newgroup:'Create a group',settings:'Settings',profile:'Edit profile',chatinfo:'Conversation details',starred:'Starred messages',privacy:'Privacy settings',support:'OruChat support',terms:'Terms & conditions',story:'Create a story',imagefilter:'Edit image before sending'})[modal]||'OruChat'}</h3><button className="icon-btn" onClick={()=>setModal('')}><X size={19}/></button></div>
      {modal==='newchat'&&<><div className="modal-search"><Search size={17}/><input autoFocus value={modalValue} onChange={e=>setModalValue(e.target.value)} onKeyDown={e=>e.key==='Enter'&&searchPeople()} placeholder="Search by name or username"/><button onClick={searchPeople}>Search</button></div><div className="people-results">{people.map(p=><div className="person-row" key={p.id}><Avatar name={p.full_name} url={canSeePeer(p,'avatar_visibility')?p.avatar_url:null} online={p.is_online&&canSeePeer(p,'online_visibility')}/><div><b>{p.full_name}</b><small>@{p.username}</small></div><button onClick={()=>startDirect(p)}>Message</button><button className="icon-btn" onClick={()=>addFriend(p)} title="Add friend"><UserPlus size={17}/></button></div>)}</div></>}
      {modal==='newgroup'&&<><label className="field-label">Group name<input value={modalValue} onChange={e=>setModalValue(e.target.value)} placeholder="Weekend plans"/></label><p className="muted small">This creates a group with you as its admin. You can add members in the next group-management update.</p><button className="primary-btn full" onClick={createGroup}>Create group</button></>}
      {modal==='profile'&&<ProfileEditor profile={profile} onUpload={uploadAvatar} onSave={async patch=>{const {data,error}=await supabase.from('profiles').update(patch).eq('id',me).select().single();if(error)notify(error.message);else{setProfile(data);setModal('');notify('Profile updated')}}}/>}
      {modal==='settings'&&<div className="settings-list"><button className="settings-action" onClick={()=>setModal('privacy')}><Shield/><span><b>Privacy & security</b><small>Last seen, online, profile photo and status visibility</small></span><ChevronDown/></button><div><Bell/><span><b>Notifications</b><small>Browser notification permissions</small></span><button onClick={requestNotifications}>Enable</button></div><div><Moon/><span><b>Appearance</b><small>Dark / light interface</small></span><button onClick={()=>setDark(x=>!x)}>Switch</button></div><button className="settings-action" onClick={()=>setModal('support')}><Heart/><span><b>Support OruChat</b><small>Scan the QR code or use UPI</small></span><ExternalLink/></button><button className="settings-action" onClick={()=>setModal('terms')}><FileText/><span><b>Terms & conditions</b><small>Usage rules and privacy information</small></span><ExternalLink/></button><div><CircleHelp/><span><b>Help & feedback</b><small>OruChat web · Version 1.1.0 · Developed by Oru Design</small></span><a href="https://www.orudesign.in" target="_blank" rel="noreferrer">Visit</a></div><button className="danger-btn" onClick={()=>supabase.auth.signOut()}><LogOut size={16}/> Sign out</button></div>}

      {modal==='privacy'&&<PrivacySettings profile={profile} onSave={async patch=>{const {data,error}=await supabase.from('profiles').update(patch).eq('id',me).select().single();if(error)notify(error.message);else{setProfile(data);notify('Privacy preferences saved')}}} onClose={()=>setModal('settings')}/>}
      {modal==='support'&&<div className="support-content"><div className="support-logo"><img src="/oruchat-logo.webp" alt="OruChat logo"/></div><h3>Support OruChat</h3><p>Scan the QR code using any UPI app, or pay using the UPI ID below.</p><img className="support-qr" src="/support-upi-qr.webp" alt="UPI QR code"/><b className="upi-id">ananduaman1-1@oksbi</b><button className="outline-btn" onClick={()=>{navigator.clipboard?.writeText('ananduaman1-1@oksbi');notify('UPI ID copied')}}>Copy UPI ID</button><p className="developer-credit">Developed by <a href="https://www.orudesign.in" target="_blank" rel="noreferrer">www.orudesign.in</a></p></div>}
      {modal==='terms'&&<div className="legal-content"><h4>OruChat — Terms & Conditions</h4><p><b>1. Account responsibility.</b> Keep your login credentials secure. You are responsible for activity under your account.</p><p><b>2. Respectful use.</b> Do not use OruChat to harass, threaten, impersonate, distribute unlawful content, or violate another person's rights.</p><p><b>3. User content.</b> You retain ownership of content you share and grant OruChat the limited technical permission needed to transmit and store it.</p><p><b>4. Privacy.</b> Profile visibility and privacy settings depend on the controls provided in the app. Do not share sensitive information with people you do not trust.</p><p><b>5. Calls and location.</b> Calls require device permissions and network access. Location is shared only when you choose the location-sharing action.</p><p><b>6. Availability.</b> OruChat is provided on an as-available basis. Free infrastructure may have usage limits, interruptions or data retention constraints.</p><p><b>7. Safety and reporting.</b> You can block contacts. Do not rely on OruChat as an emergency service.</p><p><b>8. Changes.</b> These terms may be updated as the service evolves. Continued use after updates means acceptance of the revised terms.</p><p><b>Developer:</b> <a href="https://www.orudesign.in" target="_blank" rel="noreferrer">Oru Design</a>.</p><p className="legal-note">This starter legal text is a general product template, not legal advice. Have it reviewed for your launch jurisdiction before public release.</p></div>}
      {modal==='story'&&<StoryComposer onPublish={publishStory} onCancel={()=>setModal('')}/>}
      {modal==='imagefilter'&&<ImageSendEditor file={imageToSend} onCancel={()=>{setImageToSend(null);setModal('')}} onSend={async blob=>{const file=new File([blob],imageToSend?.name||'oruchat-image.jpg',{type:'image/jpeg'});setModal('');setImageToSend(null);await uploadFile(file)}}/>}
      {modal==='chatinfo'&&<div className="settings-list"><div><Users/><span><b>{title}</b><small>{active.type==='group'?'Group conversation':'Direct conversation'}</small></span></div><div><Shield/><span><b>Connection security</b><small>Transport encryption via HTTPS. End-to-end encryption is not enabled in this version.</small></span></div><button className="outline-btn" onClick={async()=>{if(!active)return;const ok=window.confirm('Delete messages you sent in this conversation? Other participants may still see their copies.');if(!ok)return;const {error}=await supabase.from('messages').delete().eq('conversation_id',active.id).eq('sender_id',me);if(error)notify(error.message);else{setMessages(old=>old.filter(m=>m.sender_id!==me));notify('Your messages were cleared')}}}><Trash2 size={16}/> Clear my messages</button><button className="danger-btn" onClick={async()=>{if(peer?.id){const {error}=await supabase.from('blocks').insert({blocker_id:me,blocked_id:peer.id});notify(error?.message||'Contact blocked');setModal('')}}}><Ban size={16}/> Block contact</button></div>}
      {modal==='starred'&&<div className="starred-list">{messages.filter(m=>starred.includes(m.id)).map(m=><div key={m.id}><Star size={14}/><span>{m.body||m.file_name}</span></div>)}{!starred.length&&<p className="muted">Star a message to keep it here.</p>}</div>}
    </div></div>}
    {call&&<div className="call-overlay"><div className="call-card"><button className="call-close" onClick={()=>endCall()}><X/></button><Avatar name={call.peer.full_name} url={call.peer.avatar_url} size="xl"/><h2>{call.peer.full_name}</h2><p>{callStatus}</p>{call.incoming&&<button className="primary-btn" onClick={answerCall}>Answer call</button>}{call.type==='video'?<video id="remote-video" autoPlay playsInline/>:<audio id="remote-audio" autoPlay/>}<video ref={videoRef} autoPlay muted playsInline className="local-preview"/><div className="call-controls">{call.type==='video'&&<button onClick={switchCamera} title="Switch camera"><Camera size={19}/></button>}<button onClick={()=>endCall()} title="End call"><Phone size={19}/></button></div><small>Direct WebRTC · Network compatibility varies</small></div></div>}
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}

function Attachment({message,getFileUrl}){const [url,setUrl]=useState('');useEffect(()=>{let live=true;getFileUrl(message.file_path).then(u=>{if(live)setUrl(u||'')});return()=>{live=false}},[message.file_path]);if(!url)return <div className="file-loading"><File size={17}/> Loading attachment…</div>;if(message.message_type==='image')return <a href={url} target="_blank" rel="noreferrer"><img className="chat-image" src={url} alt={message.file_name||'Shared image'}/></a>;if(message.message_type==='video')return <video className="chat-video" src={url} controls/>;if(message.message_type==='audio')return <audio src={url} controls/>;return <a className="file-attachment" href={url} target="_blank" rel="noreferrer"><FileText size={22}/><span>{message.file_name||message.body}</span><Download size={16}/></a>}

function StoryFeed({me,friendIds=[],chatIds=[],onCreate,notify}){
  const [items,setItems]=useState([]),[loading,setLoading]=useState(true)
  useEffect(()=>{let live=true;(async()=>{const {data,error}=await supabase.from('stories').select('*,profiles(full_name,username,avatar_url)').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(60);if(error){notify(error.message);setLoading(false);return}const rows=await Promise.all((data||[]).map(async s=>{let url='';if(s.media_path){const {data:u}=await supabase.storage.from('story-media').createSignedUrl(s.media_path,3600);url=u?.signedUrl||''}return {...s,url}}));if(live)setItems(rows.filter(s=>{const v=s.profiles?.status_visibility||'contacts';return v==='public'||(v==='contacts'&&friendIds.includes(s.user_id))||(v==='chats'&&chatIds.includes(s.user_id))||s.user_id===me}));setLoading(false)})();return()=>{live=false}},[me,notify])
  return <div className="story-feed"><div className="story-feed-head"><div><div className="eyebrow">MOMENTS · 24 HOURS</div><h3>Stories</h3></div><button className="primary-btn" onClick={onCreate}><ImagePlus size={15}/> Create story</button></div>{loading?<p className="muted">Loading stories…</p>:!items.length?<div className="feature-panel"><div className="feature-icon"><Radio/></div><h3>No stories yet</h3><p>Share a photo, a video up to 30 seconds, or a text-only update.</p></div>:<div className="story-grid">{items.map(s=><article className="story-card" key={s.id}>{s.url&&s.story_type==='video'?<video src={s.url} controls/>:s.url?<img src={s.url} alt="Story"/>:<div className="story-text-card" style={{fontFamily:s.style_data?.font||'Inter',color:s.style_data?.textColor||'#fff'}}>{s.text_content||s.caption}</div>}{s.text_content&&s.story_type!=='text'&&<div className={`story-card-overlay anim-${s.style_data?.animation||'none'}`} style={{fontFamily:s.style_data?.font||'Inter',fontSize:`${s.style_data?.fontSize||18}px`,color:s.style_data?.textColor||'#fff',left:`${s.style_data?.x??50}%`,top:`${s.style_data?.y??50}%`}}>{s.text_content}</div>}<div className="story-card-meta"><Avatar name={s.profiles?.full_name||'User'} url={s.profiles?.avatar_url} size="sm"/><span>{s.profiles?.full_name||'OruChat user'} {s.user_id===me?'· You':''}</span></div></article>)}</div>}</div>
}

const STORY_FILTERS = [
  ['Original','none'],['Warm','sepia(.22) saturate(1.25)'],['Cool','saturate(.9) hue-rotate(12deg)'],['Mono','grayscale(1)'],['Noir','grayscale(1) contrast(1.35)'],['Vintage','sepia(.48) contrast(1.08)'],['Fade','contrast(.85) brightness(1.12) saturate(.8)'],['Vivid','saturate(1.65) contrast(1.08)'],['Bright','brightness(1.2)'],['Moody','brightness(.82) contrast(1.2)'],['Rose','hue-rotate(-18deg) saturate(1.2)'],['Golden','sepia(.3) saturate(1.5)'],['Arctic','hue-rotate(165deg) saturate(.8)'],['Dream','blur(.25px) brightness(1.08) saturate(1.2)'],['Matte','contrast(.88) saturate(.82)'],['Cinematic','contrast(1.25) saturate(.9)'],['Pop','saturate(1.9)'],['Soft','brightness(1.06) contrast(.9)'],['Dusk','hue-rotate(22deg) brightness(.88)'],['Mint','hue-rotate(75deg) saturate(.8)'],['Amber','sepia(.2) hue-rotate(-8deg)'],['Neon','saturate(2) contrast(1.25)'],['Luna','grayscale(.5) brightness(1.08)'],['Retro','sepia(.35) contrast(1.2)']]
const STORY_FONTS = ['Inter','Arial','Georgia','Impact','Trebuchet MS','Courier New','Verdana','Palatino Linotype','Comic Sans MS','Tahoma','Times New Roman','Garamond','Lucida Console','Brush Script MT','Segoe UI','Franklin Gothic Medium','Gill Sans','Rockwell','Copperplate','system-ui']

function ProfileEditor({profile,onSave,onUpload}){
  const [name,setName]=useState(profile.full_name||''),[username,setUsername]=useState(profile.username||''),[mood,setMood]=useState(profile.mood||''),[avatar,setAvatar]=useState(profile.avatar_url||''),[uploading,setUploading]=useState(false),[notice,setNotice]=useState('')
  const pick=async e=>{const f=e.target.files?.[0];if(!f)return;setUploading(true);const url=await onUpload(f);if(url){setAvatar(url);setNotice('Profile picture uploaded. Save changes to apply it.')}setUploading(false)}
  return <form className="profile-form" onSubmit={e=>{e.preventDefault();onSave({full_name:name,username:username.toLowerCase(),mood,avatar_url:avatar})}}>
    <div className="avatar-edit-row"><Avatar name={name} url={avatar} size="xl"/><div><b>Profile picture</b><small>JPG, PNG or WebP · Max 8 MB</small><label className="outline-btn upload-avatar-btn"><ImagePlus size={15}/>{uploading?'Uploading…':'Change picture'}<input type="file" accept="image/*" onChange={pick} hidden disabled={uploading}/></label></div></div>
    {notice&&<div className="notice">{notice}</div>}
    <label>Display name<input required value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Username<input required pattern="[A-Za-z0-9_]+" value={username} onChange={e=>setUsername(e.target.value)}/></label>
    <label>Current mood<input maxLength="100" value={mood} onChange={e=>setMood(e.target.value)} placeholder="Making room for good conversations."/></label>
    <button className="primary-btn full">Save changes</button>
  </form>
}

function PrivacySettings({profile,onSave,onClose}){
  const choices=[['public','Public'],['contacts','My contacts'],['chats','People I have chatted with'],['nobody','Nobody']]
  const [values,setValues]=useState({
    avatar_visibility:profile.avatar_visibility||'contacts',
    online_visibility:profile.online_visibility||'contacts',
    last_seen_visibility:profile.last_seen_visibility||'contacts',
    status_visibility:profile.status_visibility||'contacts',
    location_visibility:profile.location_visibility||'contacts'
  })
  const fields=[['avatar_visibility','Who can see my profile picture'],['online_visibility','Who can see when I am online'],['last_seen_visibility','Who can see my last seen'],['status_visibility','Who can see my status / stories'],['location_visibility','Who can receive my shared location']]
  return <div className="privacy-settings"><p className="muted small">Choose who can see each part of your profile. These preferences are stored on your account.</p>{fields.map(([key,label])=><label className="privacy-field" key={key}>{label}<select value={values[key]} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}>{choices.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>)}<div className="privacy-actions"><button className="outline-btn" onClick={onClose}>Back</button><button className="primary-btn" onClick={()=>onSave(values)}>Save privacy</button></div><p className="legal-note">Visibility settings are a client preference in this release; do not treat them as a substitute for server-side access controls.</p></div>
}


async function prepareStoryImage(file,filter,rotate,zoom){
  if(!file||!file.type.startsWith('image/'))return file
  const source=URL.createObjectURL(file)
  try{
    const img=new window.Image()
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=source})
    const swap=rotate%180!==0,canvas=document.createElement('canvas')
    canvas.width=swap?img.height:img.width;canvas.height=swap?img.width:img.height
    const ctx=canvas.getContext('2d');ctx.filter=filter
    ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotate*Math.PI/180);ctx.scale(zoom,zoom)
    ctx.drawImage(img,-img.width/2,-img.height/2)
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9))
    return blob?new File([blob],`oruchat-story-${Date.now()}.jpg`,{type:'image/jpeg'}):file
  }finally{URL.revokeObjectURL(source)}
}

function StoryComposer({onPublish,onCancel}){
  const [file,setFile]=useState(null),[text,setText]=useState(''),[filter,setFilter]=useState('none'),[rotate,setRotate]=useState(0),[zoom,setZoom]=useState(1),[font,setFont]=useState('Inter'),[fontSize,setFontSize]=useState(28),[animation,setAnimation]=useState('none'),[textColor,setTextColor]=useState('#ffffff'),[textX,setTextX]=useState(50),[textY,setTextY]=useState(50),[textOnly,setTextOnly]=useState(false),[busy,setBusy]=useState(false),[draggingText,setDraggingText]=useState(false)
  const chosen=STORY_FILTERS.find(x=>x[1]===filter)||STORY_FILTERS[0]
  const selectFile=e=>{const f=e.target.files?.[0];if(!f)return;if(f.type.startsWith('video/')){const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>{if(v.duration>30){alert('Stories can be up to 30 seconds. Please trim your video first.');setFile(null)}else setFile(f)};v.src=URL.createObjectURL(f)}else setFile(f)}
  const publish=async()=>{setBusy(true);await onPublish({file:textOnly?null:file,text,style:{filter:chosen[0],rotate,zoom,font,fontSize,animation,textColor,x:textX,y:textY},kind:textOnly?'text':file?.type.startsWith('video/')?'video':file?'image':'text'});setBusy(false)}
  return <div className="story-editor">
    <div className="story-mode-row"><button className={!textOnly?'active':''} onClick={()=>setTextOnly(false)}>Media story</button><button className={textOnly?'active':''} onClick={()=>{setTextOnly(true);setFile(null)}}><Type size={14}/> Text-only story</button></div>
    {!textOnly&&<label className="story-file-pick"><ImagePlus size={17}/>{file?file.name:'Choose photo or video (max 30 sec)'}<input type="file" accept="image/*,video/*" onChange={selectFile} hidden/></label>}
    <div className={`story-preview ${textOnly?'text-only-preview':''}`} onPointerMove={e=>{if(!draggingText)return;const r=e.currentTarget.getBoundingClientRect();setTextX(Math.max(5,Math.min(95,((e.clientX-r.left)/r.width)*100)));setTextY(Math.max(5,Math.min(95,((e.clientY-r.top)/r.height)*100)))}} onPointerUp={()=>setDraggingText(false)} onPointerCancel={()=>setDraggingText(false)} style={{background:textOnly?'linear-gradient(135deg,#173d36,#16152f)':'#080d13',touchAction:'none'}}>
      {file&&<>{file.type.startsWith('video/')?<video src={URL.createObjectURL(file)} controls muted className="story-preview-media" style={{filter,transform:`rotate(${rotate}deg) scale(${zoom})`}}/>:<img src={URL.createObjectURL(file)} className="story-preview-media" style={{filter,transform:`rotate(${rotate}deg) scale(${zoom})`}} alt="Story preview"/>}</>}
      {text&&<div className={`story-overlay-text anim-${animation}`} onPointerDown={e=>{e.preventDefault();setDraggingText(true)}} onPointerUp={()=>setDraggingText(false)} style={{fontFamily:font,fontSize:`${fontSize}px`,color:textColor,left:`${textX}%`,top:`${textY}%`,position:"absolute",transform:"translate(-50%,-50%)",pointerEvents:'auto',cursor:'move',touchAction:'none'}}>{text}</div>}
      {!file&&!text&&<span className="muted">Your story preview</span>}
    </div>
    {!textOnly&&<><label className="field-label">Photo filters · 24 options<select value={filter} onChange={e=>setFilter(e.target.value)}>{STORY_FILTERS.map(([n,v])=><option key={n} value={v}>{n}</option>)}</select></label><div className="story-tools"><button className="outline-btn" onClick={()=>setRotate(r=>(r+90)%360)}><RotateCw size={14}/> Rotate</button><label className="story-range">Crop / zoom <input type="range" min="1" max="2.5" step=".05" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div></>}
    <label className="field-label">{textOnly?'Write your text story':'Add text / caption'}<textarea rows="2" maxLength="500" value={text} onChange={e=>setText(e.target.value)} placeholder="Write something…"/></label>
    <div className="story-text-tools"><label>Font<select value={font} onChange={e=>setFont(e.target.value)}>{STORY_FONTS.map(f=><option key={f}>{f}</option>)}</select></label><label>Size<input type="range" min="16" max="48" value={fontSize} onChange={e=>setFontSize(Number(e.target.value))}/></label><label>Color<input type="color" value={textColor} onChange={e=>setTextColor(e.target.value)}/></label><label>Animation<select value={animation} onChange={e=>setAnimation(e.target.value)}><option value="none">None</option><option value="fade">Fade</option><option value="rise">Rise</option><option value="pulse">Pulse</option><option value="slide">Slide</option></select></label><label>Text horizontal<input type="range" min="10" max="90" value={textX} onChange={e=>setTextX(Number(e.target.value))}/></label><label>Text vertical<input type="range" min="10" max="90" value={textY} onChange={e=>setTextY(Number(e.target.value))}/></label></div>
    <div className="story-actions"><button className="outline-btn" onClick={onCancel}>Cancel</button><button className="primary-btn" disabled={busy||(!file&&!text.trim())} onClick={publish}>{busy?'Publishing…':'Publish story'}</button></div>
    <p className="legal-note">Stories expire after 24 hours. Story text styling is saved as metadata; animated text is previewed in this editor and is not baked into uploaded video.</p>
  </div>
}

function ImageSendEditor({file,onCancel,onSend}){
  const [filter,setFilter]=useState('none'),[rotate,setRotate]=useState(0),[zoom,setZoom]=useState(1),[busy,setBusy]=useState(false)
  const preview=URL.createObjectURL(file)
  const apply=async()=>{setBusy(true);try{const img=new window.Image();img.onload=()=>{const canvas=document.createElement('canvas');const swap=rotate%180!==0;canvas.width=swap?img.height:img.width;canvas.height=swap?img.width:img.height;const ctx=canvas.getContext('2d');ctx.filter=filter;ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotate*Math.PI/180);ctx.scale(zoom,zoom);ctx.drawImage(img,-img.width/2,-img.height/2);canvas.toBlob(async b=>{if(b)await onSend(b);setBusy(false)},'image/jpeg',.9)};img.onerror=()=>{setBusy(false);alert('Could not process this image')};img.src=preview}catch{setBusy(false)}}
  return <div className="image-send-editor"><img src={preview} alt="Image to send" style={{filter,transform:`rotate(${rotate}deg) scale(${zoom})`}}/><label className="field-label">Choose filter<select value={filter} onChange={e=>setFilter(e.target.value)}>{STORY_FILTERS.map(([n,v])=><option key={n} value={v}>{n}</option>)}</select></label><div className="story-tools"><button className="outline-btn" onClick={()=>setRotate(r=>(r+90)%360)}><RotateCw size={14}/> Rotate</button><label className="story-range">Crop / zoom <input type="range" min="1" max="2.5" step=".05" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div><div className="story-actions"><button className="outline-btn" onClick={onCancel}>Cancel</button><button className="primary-btn" disabled={busy} onClick={apply}>{busy?'Processing…':'Send image'}</button></div></div>
}

export default App
