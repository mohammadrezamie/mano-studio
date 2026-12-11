use mano_core::memory::{self,Config,Request as Q,Error};
#[test]
fn every_chip_configuration_and_address_matches_flat_memory(){
 for address_bits in [4,8]{for chip_bits in [4,8]{for banks in [1,2,4]{for lanes in [1,2,4]{for interleaved in [false,true]{
  let c=Config{address_bits,chip_bits,banks,lanes,interleaved};let depth=1u16<<address_bits;let size=depth*u16::from(banks);let width=chip_bits*lanes;let mask=((1u64<<width)-1) as u32;
  for a in 0..size{
   let s=memory::decode(c,a,true).unwrap();assert_eq!(if interleaved{s.local*u16::from(banks)+u16::from(s.bank)}else{u16::from(s.bank)*depth+s.local},a);
   assert_eq!(s.cs_n.iter().filter(|&&v|v==0).count(),1);assert_eq!(s.cs_n[usize::from(s.bank)],0);assert!(memory::decode(c,a,false).unwrap().cs_n.iter().all(|&v|v==1));
  }
  let mut flat=vec![0u32;usize::from(size)];
  let requests:Vec<_>=(0..256).map(|i|{let a=((i*37+7)%usize::from(size)) as u16;if i%3==0{Q::Read{address:a,enabled:i%5!=0}}else{Q::Write{address:a,value:(0x89abcdefu32.wrapping_mul(i as u32+1))&mask,enabled:i%5!=0}}}).collect();
  let t=memory::trace(c,&requests).unwrap();
  assert_eq!((t.depth,t.width,t.size),(depth,width,size));
  for (r,f) in requests.iter().zip(t.frames){
   let (a,en,w)=match *r{Q::Read{address,enabled}=>(address,enabled,None),Q::Write{address,enabled,value}=>(address,enabled,Some(value))};let a=usize::from(a);
   assert_eq!(f.before,flat[a]);let expected=w.unwrap_or(flat[a]);
   assert_eq!(f.pieces.iter().enumerate().map(|(i,&v)|u32::from(v)<<(i*usize::from(chip_bits))).sum::<u32>(),expected);
   if en{if let Some(v)=w{flat[a]=v;}}
   assert_eq!(f.after,flat[a]);assert_eq!(f.value,if en&&w.is_none(){Some(flat[a])}else{None});
  }
 }}}}}
}
#[test]
fn exhaustive_cam_word_key_and_mask(){
 for word in 0..=255u8{for key in 0..=255u8{for mask in 0..=255u8{
  let r=memory::cam([None,Some(word),None,None,None,None,None,None],key,mask);
  let expected=(0..8).all(|bit|mask&(1<<bit)==0||(word&(1<<bit))==(key&(1<<bit)));
  assert_eq!(r.first,expected.then_some(1));assert_eq!(r.comparisons[0],None);
 }}}
}
#[test]
fn masked_cam_priority_disabled_write_and_invalid_request(){
 let r=memory::cam([None,Some(0xa1),Some(0xb2),Some(0xaf),None,None,None,Some(0xa0)],0xa0,0xf0);
 assert_eq!(r.matches,vec![1,3,7]);assert_eq!(r.first,Some(1));assert_eq!(memory::cam([None;8],0,0).first,None);
 let c=Config{address_bits:4,chip_bits:4,banks:2,lanes:1,interleaved:false};
 let t=memory::trace(c,&[Q::Write{address:16,value:15,enabled:true},Q::Write{address:16,value:0,enabled:false},Q::Read{address:16,enabled:true}]).unwrap();
 assert_eq!(t.frames[2].value,Some(15));assert_eq!(t.frames[1].selection.cs_n,vec![1,1]);
 assert_eq!(memory::trace(c,&[Q::Write{address:0,value:16,enabled:false}]),Err(Error::Word));
 assert_eq!(memory::trace(c,&[Q::Read{address:32,enabled:false}]),Err(Error::Address));
}
