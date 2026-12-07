use mano_core::rtl::{translate_auto,translate_timed};

const DECODE: &str = "AR ← IR(0-11), VECTOR ← Decode IR(12-14), I ← IR(15)";

#[test]
fn decoder_vector_aliases_are_equivalent_in_timed_and_untimed_fetch() {
    for vector in ["D0-D7", "D0...D7", "D0, ..., D7", "D₀ … D₇", "d₀, …, d₇", "D₀–D₇"] {
        let decode=DECODE.replace("VECTOR",vector);
        let timed=format!("R′T₀: AR ← PC\nR′T₁: IR ← M[AR], PC ← PC+1\nR′T₂: {decode}\nD₇ I′ T₃: E ← 0, SC ← 0");
        let untimed=format!("AR ← PC\nIR ← M[AR], PC ← PC+1\n{decode}\nE ← 0");
        let strict=translate_timed(&timed).unwrap_or_else(|e|panic!("{vector}: {e:?}"));
        assert_eq!((strict[0].line,strict[0].assembly()),(4,"CLE".to_owned()));
        for source in [timed,untimed] {
            let automatic=translate_auto(&source).unwrap_or_else(|e|panic!("{vector}: {e:?}"));
            assert_eq!(automatic.len(),1);
            assert_eq!((automatic[0].line,automatic[0].assembly.as_str()),(4,"CLE"));
        }
    }
}

#[test]
fn malformed_or_out_of_context_decoder_vectors_do_not_emit_assembly() {
    for decode in [
        DECODE.replace("VECTOR","D1...D7"),
        DECODE.replace("VECTOR","D0, ... D7"),
        DECODE.replace("VECTOR","D0..D7"),
        DECODE.replace("VECTOR","D0....D7"),
        DECODE.replace("VECTOR","D0...D70"),
        DECODE.replace("VECTOR","D7...D0"),
        DECODE.replace("VECTOR","D0...D7").replace("IR(12-14)","IR(0-11)"),
        DECODE.replace("VECTOR","D0...D7").replace("I ← IR(15)","I ← 0"),
        DECODE.replace("VECTOR","D0...D7").replace("AR ← IR(0-11)","D0-D7 ← Decode IR(12-14)"),
        "AR ← D0...D7, I ← IR(15)".to_owned(),
    ] {
        let input=format!("T0: AR ← PC\nT1: IR ← M[AR], PC ← PC+1\nT2: {decode}\nD7I'T3: E ← 0, SC ← 0");
        assert!(translate_timed(&input).is_err(),"{input}");
        assert!(translate_auto(&input).is_err(),"{input}");
    }
    assert!(translate_auto("AC ← M[D0...D7]").is_err());
    assert!(translate_auto("D7I'T3: D0...D7 ← Decode IR(12-14), E ← 0, SC ← 0").is_err());
}

#[test]
fn syntax_error_after_the_vector_keeps_its_physical_scalar_column() {
    let bad_line="R′T₂: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← 💥";
    let input=format!("R′T₀: AR ← PC\nR′T₁: IR ← M[AR], PC ← PC+1\n{bad_line}\nD7I'T3: E ← 0, SC ← 0");
    let err=translate_auto(&input).unwrap_err();
    assert_eq!((err.code,err.line,err.column),("RTL_SYNTAX",3,bad_line.chars().position(|c|c=='💥').unwrap()+1));
}

#[test]
fn localized_digits_and_paired_arabic_commas_are_bounded_to_the_complete_decoder_vector() {
    fn trace(vector:&str,tail:&str)->String{
        format!("R′T۰: AR ← PC; R′T١: IR ← M[AR], PC ← PC + 1; R′T₂: {vector} ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15); {tail}")
    }
    let cle="D۷ I′ T٣ rB۱۰: E ← 0, SC ← 0";
    for vector in ["D۰، …، D۷","D٠، ...، D٧","D۰-D٧","D₀، …, D۷"]{
        let source=format!("# classroom copy\r\n{}",trace(vector,cle));
        let timed=mano_core::rtl::translate_timed(&source).unwrap();
        let auto=mano_core::rtl::translate_auto(&source).unwrap();
        assert_eq!((timed.len(),timed[0].line,timed[0].assembly().as_str()),(1,2,"CLE"),"{source}");
        assert_eq!((auto.len(),auto[0].line,auto[0].assembly.as_str()),(1,2,"CLE"),"{source}");
    }
    for broken in ["D۰، … D۷","D۰ …، D۷","D۱، …، D۷","D۰، …، D۶","D۰، -، D۷","D０، …، D７","D۰، D۱، D۷"]{
        let source=trace(broken,cle);
        assert!(mano_core::rtl::translate_timed(&source).is_err(),"{source}");
        assert!(mano_core::rtl::translate_auto(&source).is_err(),"{source}");
    }
    // A recognized vector must not hide another unsupported body token or
    // change the original physical scalar column after an inline clock.
    let row=trace("D۰، …، D۷","T۳: E ← 💥, SC ← 0");
    let source=format!("# classroom copy\r\n{row}");
    for error in [mano_core::rtl::translate_timed(&source).unwrap_err(),mano_core::rtl::translate_auto(&source).unwrap_err()]{
        assert_eq!((error.code,error.line,error.column),("RTL_SYNTAX",2,row.chars().position(|c|c=='💥').unwrap()+1));
    }
    assert!(mano_core::rtl::translate_auto("T۳: E ← 0، SC ← 0").is_err());
    assert!(mano_core::rtl::translate_auto("AC ← M[۱۰۰]").is_err());
}
