//! Exhaustive decoder-group mutations for every execution row in the textbook corpus.
//! Expected valid outputs come from the independent literal ASM fixture; mutations
//! change only the decoder qualifier, never the transfer body or timing label.
use mano_core::rtl::{translate_auto,translate_timed};

const CONTROLS:[&str;10]=["D0","D1","D2","D3","D4","D5","D6","D7I'","D7I","D7'I"];

fn fixture_blocks()->Vec<Vec<String>>{
    let mut blocks=Vec::<Vec<String>>::new();
    for raw in include_str!("../../../examples/textbook_decoder_qualified.rtl").lines(){
        if raw.trim().is_empty(){continue;}
        if raw.trim_start().starts_with("T0:"){blocks.push(Vec::new());}
        blocks.last_mut().expect("each fixture instruction starts with T0").push(raw.to_owned());
    }
    blocks
}

fn control_and_time(line:&str)->Option<(String,String)>{
    let (head,_)=line.split_once(':')?;
    let normalized=head.chars().filter(|c|!c.is_whitespace())
        .map(|c|c.to_ascii_uppercase()).collect::<String>();
    let (control,time)=normalized.rsplit_once('T')?;
    if control.is_empty()||time.is_empty()||control=="D0-D7"{return None;}
    Some((control.to_owned(),time.to_owned()))
}

fn with_control(line:&str,control:&str)->String{
    let (_,time)=control_and_time(line).expect("execution row has a decoder/timing label");
    let (_,body)=line.split_once(':').expect("execution row has a transfer body");
    format!("{control}T{time}:{body}")
}

fn assert_rejected(source:&str,case:&str){
    let strict=translate_timed(source).unwrap_err();
    assert!((1..=source.lines().count()).contains(&strict.line),
        "strict diagnostic outside source for {case}: {strict:?}");
    let automatic=translate_auto(source).unwrap_err();
    assert!((1..=source.lines().count()).contains(&automatic.line),
        "automatic diagnostic outside source for {case}: {automatic:?}");
}

#[test]
fn every_execution_row_rejects_all_other_decoder_groups(){
    let blocks=fixture_blocks();
    let expected=include_str!("../../../examples/textbook_decoder_qualified.asm")
        .lines().collect::<Vec<_>>();
    assert_eq!(blocks.len(),32);
    assert_eq!(expected.len(),blocks.len());

    let mut mutations=0usize;
    for (block_index,block) in blocks.iter().enumerate(){
        let original=block.join("\n");
        assert_eq!(translate_timed(&original).unwrap()[0].assembly(),expected[block_index],
            "literal fixture block {block_index} must remain valid");

        let rows=block.iter().enumerate().filter_map(|(index,line)|{
            control_and_time(line).map(|(control,time)|(index,control,time))
        }).collect::<Vec<_>>();
        assert!(!rows.is_empty(),"fixture block {block_index} has no execution row");

        // Change each execution row independently. This catches a wrong
        // qualifier on later steps even when the first step remains correct.
        for (row_index,correct,_) in &rows{
            for wrong in CONTROLS.iter().copied().filter(|candidate|*candidate!=correct.as_str()){
                let mut changed=block.clone();
                let relabeled=with_control(&changed[*row_index],wrong);
                changed[*row_index]=relabeled;
                let text=changed.join("\n");
                assert_rejected(&text,&format!(
                    "block {block_index}, row {row_index}, {correct} -> {wrong}"
                ));
                mutations+=1;
            }
        }

        // Also change every instruction-execution row to the same wrong
        // decoder while preserving a valid indirect-pointer step, if present.
        // A uniformly wrong decoder must not turn a known transfer sequence
        // into a different opcode.
        let pointer=rows.iter().find(|(_,control,_)|control.as_str()=="D7'I").map(|(index,_,_)|*index);
        let operation_rows=rows.iter().filter(|(index,_,_)|Some(*index)!=pointer)
            .map(|(index,control,_)|(*index,control.as_str())).collect::<Vec<_>>();
        assert!(!operation_rows.is_empty());
        let correct=operation_rows[0].1;
        assert!(operation_rows.iter().all(|(_,control)|*control==correct),
            "fixture block {block_index} mixes instruction decoder groups");
        for wrong in CONTROLS.iter().copied().filter(|candidate|*candidate!=correct){
            let mut changed=block.clone();
            for (row_index,_) in &operation_rows{
                let relabeled=with_control(&changed[*row_index],wrong);
                changed[*row_index]=relabeled;
            }
            let text=changed.join("\n");
            assert_rejected(&text,&format!(
                "block {block_index}, all execution rows, {correct} -> {wrong}"
            ));
            mutations+=1;
        }
    }
    // 51 individual execution rows × 9 wrong controls, plus 32 complete
    // execution groups × 9 wrong controls. This count guards fixture drift.
    assert_eq!(mutations,747);
}
