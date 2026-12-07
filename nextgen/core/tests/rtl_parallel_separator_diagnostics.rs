use mano_core::rtl::{translate_auto,translate_timed,translate_untimed,Diagnostic};

fn at(row:&str,needle:&str)->usize{
    let start=row.find(needle).unwrap();
    row[..start+needle.rfind(',').unwrap()].chars().count()+1
}

#[test]
fn timed_empty_transfers_select_the_extra_comma_on_the_physical_row(){
    let cases=[
        ("\tI′D۷T۳rB۱۰:   , E ← 0, SC ← 0", "   , E"),
        ("I′D۷T۳rB۱۰: E ← 0, SC ← 0; T۳: AC ← 0,    , SC ← 0", ",    ,"),
        ("I′D۷T۳rB۱۰: E ← 0, SC ← 0; T۳: AC ← 0, SC ← 0,     ", ",     "),
    ];
    for (row,needle) in cases{
        let col=at(row,needle);
        let source=format!("\u{feff}# lecture 🔬\r\n{row} // trailing comment, not another transfer");
        for d in [translate_timed(&source).unwrap_err(),translate_auto(&source).unwrap_err()]{
            assert_eq!((d.code,d.line,d.column),("RTL_SYNTAX",2,col),"{row}: {d:?}");
        }
    }
}

#[test]
fn untimed_commas_keep_their_columns_after_an_earlier_sequential_group(){
    for (row,marker) in [
        ("AC ← 0;  , E ← 0", ", E"),
        ("AC ← 0; E ← 0,\t  , SC ← 0", ", SC"),
        ("AC ← 0; E ← 0,    ", ",    "),
    ]{
        let source=format!("# classroom\r{row} # note, not a transfer");
        let expected=at(row,marker);
        for d in [translate_untimed(&source).unwrap_err(),translate_auto(&source).unwrap_err()]{
            assert_eq!((d.code,d.line,d.column),("RTL_SYNTAX",2,expected),"{row}: {d:?}");
        }
    }
}

#[test]
fn removing_the_extra_comma_restores_the_original_instructions_only(){
    let timed="I′D۷T۳rB۱۰: E ← 0, SC ← 0; T۳: AC ← 0, SC ← 0";
    let plain="E ← 0; AC ← 0";
    for source in [timed,plain]{
        let result=translate_auto(source).unwrap();
        assert_eq!(result.iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>(),["CLE","CLA"]);
    }
    let missing=translate_timed("  T3:").unwrap_err();
    assert_eq!(missing,Diagnostic{line:1,column:6,code:"RTL_SYNTAX",message:"Missing transfer after timing label or comma"});
}
