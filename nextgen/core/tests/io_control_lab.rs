use mano_core::io_control::{handshake,interrupts,select,Mode,Action as A,IrqAction as I};
#[test]
fn all_bytes_both_handshake_modes_and_wrong_order(){
 for v in 0..=255u8{for mode in [Mode::Source,Mode::Destination]{
 let seq=if mode==Mode::Source{[A::Offer(v),A::Accept,A::ReleaseData,A::ReleaseReady]}else{[A::Request,A::Provide(v),A::Receive,A::ReleaseData]};
 let t=handshake(mode,&seq).unwrap();
 let signals=if mode==Mode::Source{[(true,false),(true,true),(false,true),(false,false)]}else{[(false,true),(true,true),(true,false),(false,false)]};
 for(i,f)in t.iter().enumerate(){assert_eq!((f.valid,f.ready),signals[i]);assert_eq!(f.bus,f.valid.then_some(v));assert_eq!(f.captured,(i==if mode==Mode::Source{1}else{2}).then_some(v));assert_eq!(f.phase,(i as u8+1)%4);}
 for phase in 0..4{let mut actions=seq[..phase].to_vec();actions.push(seq[(phase+1)%4]);actions.extend_from_slice(&seq[phase..]);let x=handshake(mode,&actions).unwrap();assert!(x[phase].rejected);assert_eq!(x[phase].phase,phase as u8);assert_eq!(x.last().unwrap(),t.last().unwrap());}
 }}
}
#[test]
fn exhaustive_irq_masks_service_and_enable(){
 for pending in 0..16u8{for mask in 0..16u8{for enabled in [false,true]{for service in [None,Some(0),Some(1),Some(2),Some(3)]{
 let s=select(pending,mask,enabled,service);
 let eligible=(0..4u8).filter(|&v|enabled&&pending&(1<<v)!=0&&mask&(1<<v)!=0&&service.is_none_or(|x|v<x)).collect::<Vec<_>>();
 assert_eq!(s.eligible,eligible.iter().fold(0,|bits,&v|bits|(1<<v)));assert_eq!(s.winner,eligible.first().copied());
 assert_eq!(s.vector,s.winner.map(|v|256+4*u16::from(v)));assert_eq!(s.grants.iter().filter(|g|g.1).count(),usize::from(s.winner.is_some()));
 for i in 1..4{assert_eq!(s.grants[i].0,s.grants[i-1].2);}
 }}}}
}
#[test]
fn nested_service_masked_pending_and_atomic_rejection(){
 let t=interrupts(&[I::Eoi,I::Request(3),I::Ack,I::Request(3),I::Request(1),I::Ack,I::Request(2),I::Ack,I::Request(0),I::Ack,I::Eoi,I::Eoi,I::Mask(4),I::Ack,I::Eoi,I::Eoi,I::Enable(false),I::Ack,I::Enable(true),I::Mask(15),I::Ack]).unwrap();
 assert!(t[0].rejected&&t[7].rejected&&t[17].rejected);assert_eq!(t[9].service,vec![3,1,0]);assert_eq!(t[13].ack,Some(2));assert_eq!(t[20].ack,Some(3));assert_eq!(t[20].pending,0);
 assert_eq!(interrupts(&[I::Request(4)]),Err("IRQ_RANGE"));assert_eq!(interrupts(&[I::Mask(16)]),Err("IRQ_RANGE"));assert_eq!(handshake(Mode::Source,&[A::Accept;257]),Err("IO_LIMIT"));
}
