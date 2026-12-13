//! Integration evidence: run both existing native engines without browser fixtures.
//! The admitted domain deliberately has no physical-frame reuse.
use mano_core::{cache,virtual_memory as vm};
use cache::{Replacement as R,WritePolicy as W,Request as C};
use vm::{Policy as P,Request as Q};

fn translate(requests:&[Q],frames:&[vm::Frame])->Vec<C>{
    assert_eq!(requests.len(),frames.len());
    let mut mapping=[None;16];
    let mut owners=[None;4];
    requests.iter().zip(frames).map(|(&request,f)|{
        let (a,write)=match request{Q::Read(a)=>(a,None),Q::Write(a,w)=>(a,Some(w))};
        let vpn=usize::from(a/16);
        let frame=usize::from(f.frame);
        assert!(frame<4);
        assert_eq!(f.evicted,None);
        assert!(!f.written_back);
        assert_eq!(f.address,a);
        assert_eq!(usize::from(f.vpn),vpn);
        assert_eq!(u16::from(f.offset),a%16);
        assert_eq!(u16::from(f.physical),16*u16::from(f.frame)+a%16);
        assert_eq!(f.owners[frame],Some(vpn as u8));
        assert_eq!(f.pages[vpn].frame,Some(f.frame));
        if let Some(old)=mapping[vpn]{assert_eq!(old,f.frame);}
        if let Some(old)=owners[frame]{assert_eq!(old,vpn);}
        mapping[vpn]=Some(f.frame);owners[frame]=Some(vpn);
        match write{Some(w)=>C::Write(u16::from(f.physical),w),None=>C::Read(u16::from(f.physical))}
    }).collect()
}
fn run(ways:u8,replacement:R,policy:W,requests:&[C])->cache::Trace{
    cache::trace(cache::Config{ways,replacement,policy},requests).unwrap()
}

#[test]
fn literal_conflict_and_dirty_eviction_follow_the_translated_address_stream(){
    let q=[Q::Write(0,0xcafe),Q::Read(0x20),Q::Read(0x40),Q::Read(0)];
    let v=vm::trace(P::Fifo,4,&q).unwrap();
    let c=translate(&q,&v);
    assert_eq!(c,[C::Write(0,0xcafe),C::Read(0x10),C::Read(0x20),C::Read(0)]);
    assert_eq!(v[3].totals.faults,3);
    assert!(v[3].hit);
    for (ways,hits,reads,writes) in [(1,0,16,4),(2,0,16,4),(4,1,12,0),(8,1,12,0)]{
        let t=run(ways,R::Lru,W::Back,&c);
        let last=&t.frames[3];
        assert_eq!(last.totals.hits,hits);
        assert_eq!(last.totals.misses,4-hits);
        assert_eq!(last.totals.reads,reads);
        assert_eq!(last.totals.writes,writes);
        assert_eq!(last.value,Some(0xcafe));
    }
}

#[test]
fn all_native_policy_combinations_preserve_virtual_words_across_stable_frames(){
    // 2 paging policies * 2 TLB sizes * 4 associativities * 2 replacement
    // policies * 2 write policies * 16 seeded, bounded 256-request streams.
    for seed in 0..16u32{
        let vpns=[seed as u16,(seed as u16+5)%16,(seed as u16+9)%16,(seed as u16+13)%16];
        let mut rng=seed+1;
        let requests:Vec<Q>=(0..256).map(|i|{
            rng=rng.wrapping_mul(1664525).wrapping_add(1013904223);
            // Visit all four pages before randomized reuse; include zero writes.
            let vpn=vpns[if i<4{i}else{((rng>>20)&3) as usize}];
            let a=vpn*16+((rng>>12)&15) as u16;
            if i%3==0{Q::Write(a,if i%17==0{0}else{(rng>>16) as u16})}else{Q::Read(a)}
        }).collect();
        let mut flat=[0u16;256];
        let expected:Vec<u16>=requests.iter().map(|&q|match q{
            Q::Read(a)=>flat[usize::from(a)],
            Q::Write(a,w)=>{flat[usize::from(a)]=w;w}
        }).collect();
        for p in [P::Fifo,P::Lru]{for size in [2,4]{
            let v=vm::trace(p,size,&requests).unwrap();
            let c=translate(&requests,&v);
            assert_eq!(v.last().unwrap().totals.faults,4);
            for ways in [1,2,4,8]{for r in [R::Lru,R::Fifo]{for w in [W::Back,W::Through]{
                let t=run(ways,r,w,&c);
                for (i,(vf,cf)) in v.iter().zip(&t.frames).enumerate(){
                    assert_eq!(vf.value,expected[i]);
                    assert_eq!(cf.value,Some(expected[i]));
                    assert_eq!(cf.address,Some(u16::from(vf.physical)));
                    assert_eq!(cf.totals.hits+cf.totals.misses,(i+1) as u16);
                    assert_eq!(cf.ram_reads,if cf.hit==Some(true){0}else{4});
                }
                // Compare architectural contents after the run. Dirty cache
                // lines override backing RAM; the two models need not have
                // equal raw RAM while write-back is pending.
                let mut effective=t.ram.clone();
                let sets=usize::from(8/ways);
                for (i,line) in t.frames.last().unwrap().lines.iter().enumerate(){
                    if let Some(tag)=line.tag{
                        let base=(usize::from(tag)*sets+i/usize::from(ways))*4;
                        effective[base..base+4].copy_from_slice(&line.data);
                    }
                }
                let last=v.last().unwrap();
                for (frame,owner) in last.owners.iter().enumerate(){
                    let vpn=usize::from(owner.unwrap());
                    assert_eq!(&effective[frame*16..frame*16+16],&flat[vpn*16..vpn*16+16]);
                    assert_eq!(&last.ram[frame],&flat[vpn*16..vpn*16+16]);
                }
            }}}
        }}
    }
}
