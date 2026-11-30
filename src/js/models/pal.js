// PAL as both ends of an aerial lead keep it [A], ITU-R BT.470-6 (1998):
// https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf

// The chrominance subcarrier of I/PAL, "4 433 618.75 ± 1" Hz, Table 2 item 2.11.
const SUBCARRIER = 4433618.75

// The nominal line period, 64 µs, Table 1-1, in seconds.
const LINE = 64e-6

// "E′U = 0.493 (E′B − E′Y)", "E′V = 0.877 (E′R − E′Y)", Table 2 item 2.5, the V
// term's sign "changing for each line", item 2.9.
const U_WEIGHT = 0.493,
  V_WEIGHT = 0.877

export { LINE, SUBCARRIER, U_WEIGHT, V_WEIGHT }
