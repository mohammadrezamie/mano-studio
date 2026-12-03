# Chapter 1 portable exercises

These examples use the versioned JSON format and the existing Logic Lab pages. Open the matching page, choose Open exercise, select the file, and confirm replacement. No internet or separate runtime is required. Saving changes produces another portable exercise file. State-machine loading resets the current state and trace; equations and analyses are regenerated, not trusted from a file.

| File | Expected learning outcome |
|---|---|
| karnaugh-corners.mano-exercise.json | Four corner cells (0,2,8,10) form a single wrap-around group; expression B'D'. |
| karnaugh-dont-care.mano-exercise.json | POS example: compare specified output cells and legal X completions. |
| fsm-moore-reduction.mano-exercise.json | Four encoded states, two reachable and equivalent; reduced machine has one abstract state. |
| fsm-mealy-101.mano-exercise.json | Overlapping sequence detector: input 10101 yields pre-edge outputs 00101. Three reachable classes, unused code 3 returns to reset. |

Format v1: `format=mano-exercise`, `version=1`; `kind=karnaugh` contains values in binary minterm order and SOP/POS; `kind=state-design` contains bits, mode, flipflop and complete rows [next state, output] in Q then X order. Maximum accepted file size 32 KiB; strict validation before replacement. No saved simulation histories, imported signal aliases, or physical netlists. Save physical combinational circuits through existing circuit-document actions instead.
