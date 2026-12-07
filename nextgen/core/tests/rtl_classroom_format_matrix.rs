use mano_core::rtl::{translate_auto,translate_timed};

const TRACE: &str=include_str!("../../../examples/textbook_decoder_qualified.rtl");
const EXPECTED: &str=include_str!("../../../examples/textbook_decoder_qualified.asm");

fn formatted_groups(qualified:bool, vector:&str, arrow:&str)->Vec<Vec<String>>{
    let mut groups=Vec::new();
    let mut current=Vec::new();
    for row in TRACE.lines().filter(|row|!row.trim().is_empty()){
        let (prefix,transfer)=row.split_once(':').unwrap();
        let prefix=if qualified&&matches!(prefix,"T0"|"T1"|"T2"){
            format!("R′{prefix}")
        }else{prefix.to_owned()};
        let transfer=transfer.replace("D0-D7",vector).replace('←',arrow);
        current.push(format!("{prefix}:{transfer}"));
        if row.ends_with("SC ← 0"){groups.push(std::mem::take(&mut current));}
    }
    assert!(current.is_empty());
    groups
}

#[test]
fn the_complete_textbook_matrix_survives_combined_classroom_formatting(){
    let expected=EXPECTED.lines().filter(|row|!row.trim().is_empty()).collect::<Vec<_>>();
    assert_eq!(expected.len(),32);
    for qualified in [false,true]{
        for separator in ["; ","\n",";\t"]{
            for vector in ["D0-D7","D0...D7","D₀ … D₇","D₀, …, D₇"]{
                for arrow in ["←","<-",":=","⟵"]{
                    let groups=formatted_groups(qualified,vector,arrow);
                    let lines=(1..=groups.len()).collect::<Vec<_>>();
                    let source=groups.iter().map(|g|g.join(separator)).collect::<Vec<_>>().join("\r\n");
                    let actual=translate_timed(&source).unwrap();
                    let auto=translate_auto(&source).unwrap();
                    let rendered=actual.iter().map(|x|x.assembly()).collect::<Vec<_>>();
                    assert_eq!(rendered.iter().map(String::as_str).collect::<Vec<_>>(),expected);
                    assert_eq!(auto.iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>(),expected);
                    if separator!="\n"{
                        assert_eq!(actual.iter().map(|x|x.line).collect::<Vec<_>>(),lines);
                        assert_eq!(auto.iter().map(|x|x.line).collect::<Vec<_>>(),lines);
                    }
                }
            }
        }
    }
}

#[test]
fn a_missing_label_or_reset_does_not_silently_keep_the_earlier_output(){
    let mut groups=formatted_groups(true,"D₀, …, D₇","←");
    let last=groups.last_mut().unwrap().last_mut().unwrap();
    *last=last.replace(", SC ← 0","");
    let source=groups.iter().map(|g|g.join("; ")).collect::<Vec<_>>().join("\n");
    assert_eq!(translate_timed(&source).unwrap_err().code,"RTL_INCOMPLETE");
    assert_eq!(translate_auto(&source).unwrap_err().code,"RTL_INCOMPLETE");
    let distinct=source.replacen("; R′T1:","; ",1);
    assert_eq!(translate_timed(&distinct).unwrap_err().code,"RTL_TIMING");
}
