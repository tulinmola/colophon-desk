/*
 * cpc.c — a 464, a 664 or a 6128 on the desk: the machine that runs, the disc
 * in its drive, the tape in a 464's datacorder, and the sound at its socket.
 */
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

#include "cpc.h"
#include "desk.h"
#include "dsk.h"
#include "floppy.h"
#include "gate_array.h"
#include "tape.h"
#include "tzx.h"

/* The 464's 64K, eight "HM4864U-2" by its parts list and "HM4864P-2" by the
   table beside its board [A], CPC464 Service Manual pp. 13 and 17:
   https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics */
#define DESK_CPC464_RAM_SIZE 0x10000

/* A 6128's 128K, and the 664's 64K, its eight "HM4864U-2" of 64K bits each
   [A], CPC664 Service Manual p. 21:
   https://archive.org/details/amstrad-cpc-664-service-manual. Each has a 32K
   image holding its operating system and BASIC beside the 16K AMSDOS that
   comes with the disc interface. */
#define DESK_CPC6128_RAM_SIZE 0x20000
#define DESK_CPC664_RAM_SIZE 0x10000
#define DESK_BASIC_AT 0x4000
#define DESK_AMSDOS_SIZE 0x4000

typedef char cpc_memory_fits[DESK_CPC6128_RAM_SIZE <= DESK_RAM_SIZE ? 1 : -1];
typedef char cpc_raster_fits
    [CPC_FRAMEBUFFER_WIDTH * CPC_FRAMEBUFFER_HEIGHT <= DESK_FRAMEBUFFER_SIZE ? 1 : -1];

/* Which type of 6845 a given 6128 carried is not settled here, and type 0, the
   HD6845S or UM6845, is taken: "it can be assumed that the first CRTC's used
   were type 0s, since this function is used and programmed by the ROM" [C],
   The Amstrad CPC CRTC Compendium v1.11 ch. 4.2,
   https://shaker.logonsystem.eu/ACCC1.11-EN.pdf, and MAME builds the 6128 with
   an HD6845S [C],
   https://github.com/mamedev/mame/blob/079ac58c453b09a3ffd8267d1c611b4d2c63795b/src/mame/amstrad/amstrad.cpp#L928.
   A choice, not a measurement of any one machine. */
#define DESK_CPC6128_CRTC_TYPE 0

/* The 664's is Hitachi's, "IC108 HD6845SP" [A], CPC664 Service Manual p. 21,
   which the Compendium above numbers type 0 [C]. */
#define DESK_CPC664_CRTC_TYPE 0

/* The 464's is the same part, "IC108 HD6845SP CRTC" [A], CPC464 Service
   Manual p. 13, which its parts list prints "HK6845SP" under one part number,
   170106 [A], p. 17. */
#define DESK_CPC464_CRTC_TYPE 0

/* Drive A, a machine's own or a DDI-1's, is the one the core numbers 0. */
#define DESK_DRIVE 0

/* "LK4 is fitted for 60 Hz TV standards and omitted for 50 Hz standards", and
   every country the desk's machines were sold in watched 50 Hz television:
   SOFT 968, https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual */
#define DESK_FIFTY_HZ true

/* A CPC's own discs are a fifth of this. The rest is for the extended images
   of protected ones, which store every reading of an unstable sector. */
#define DESK_DISC_SIZE 0x100000

/* The largest of the 3,536 images in archive.org's collection of CPC tapes is
   747K [E]: https://archive.org/details/amstrad-cpc-cdt-collection */
#define DESK_TAPE_SIZE 0x100000

/* The socket's two sides, as cpc_sound_socket gives them. */
#define DESK_CPC_SOUND_CHANNELS 2

static cpc_t cpc;
static uint8_t amsdos[DESK_AMSDOS_SIZE];

/* A floppy borrows its image where it lies, so this buffer is the disc while
   it is in the drive and where its writes land. A new image is written over it
   only on the way into desk_insert_disc, which takes the old disc out before
   reading the new, and the machine runs no tick in between. */
static uint8_t disc_image[DESK_DISC_SIZE];
static floppy_t disc;
static const char *disc_problem;

/* Whether the drive holds one, which a machine made again has to be told: a
   disc left in a drive is still in it when the power comes back. */
static bool disc_in;

/* The lamp's line as the cycles ran, held until it is read: a lens dark for a
   frame between one command and the next would blink where the machine's does
   not. */
static bool drive_worked;

/* What the drive's own bezel calls its IN USE lamp. The user manual has it show
 * "data being read from, or written to the disc", and says a second drive's
 * "will illuminate constantly. It will extinguish when the main disc drive
 * within the computer (Drive A) is reading or writing to disc" [A]:
 * https://archive.org/details/amstrad-cpc-6128-user-manual — the behaviour of a
 * select line the two drives share inverted, and not of the motor, which the
 * machine leaves running and which turns both drives at once.
 *
 * A drive is selected by the command that names it, so the lamp answers a try
 * as well as a reading: a command that finds no disc names the drive, fails,
 * and goes straight to its result phase without ever executing. A seek and a
 * recalibrate the chip hands back at once and steps on its own time, so a
 * stepping head stands beside the two phases here. */
static bool drive_at_work(void) {
  const upd765_unit_t *unit = &cpc.fdc.units[DESK_DRIVE];
  const bool executing = cpc.fdc.phase == UPD765_PHASE_EXECUTION;
  const bool reporting = cpc.fdc.phase == UPD765_PHASE_RESULT;
  const bool ours = cpc.fdc.unit == DESK_DRIVE;
  const bool answering = (executing || reporting) && ours;

  return answering || unit->seeking;
}

/* The image is borrowed where it lies, as a disc's is, and is written over
   only on the way into desk_insert_tape, with no tick run in between. A tape
   outlives the machine, as a disc does. */
static uint8_t tape_image[DESK_TAPE_SIZE];
static uint32_t tape_length;
static tzx_t tape_reader;
static tape_t deck;
static const char *tape_problem;
static bool tape_in;

static const tzx_machine TAPE_READ_BY = {.rules = TZX_AMSTRAD, .clock_hertz = CPC_CLOCK_HERTZ};

/* PLAY down and PAUSE up: the head is on the tape, and the relay alone turns
   it. With PLAY up the head is drawn back and reads nothing, which is what
   the machine makes of an empty deck. */
static bool tape_engaged;

/* How far the tape has passed the head since its start, in the board's
   ticks. A tape runs on past the end of what is recorded on it. */
static uint64_t tape_run;

/* A tape wound to a place inside a pulse is held at that pulse's level for
   what is left of it, before the reader is asked for the next. */
static tape_pulse_t pulse_cut;
static bool pulse_cut_held;

static bool next_pulse(void *reader, tape_pulse_t *pulse) {
  if (pulse_cut_held) {
    pulse_cut_held = false;
    *pulse = pulse_cut;
    return true;
  }

  return tzx_next_pulse(reader, pulse);
}

/* The deck stands in the machine only while its head is on a tape: cpc.c
   takes PLAY to be down for as long as a tape is in. */
static void seat_tape(void) {
  const bool reading = tape_in && tape_engaged;

  cpc_insert_tape(&cpc, reading ? &deck : NULL);
}

/* The sound chip's outputs as the last tick left them, a byte each: the
   socket moves with them and with nothing else. */
static uint32_t last_outputs;

static bool sound_moved(void) {
  const uint8_t *output = cpc.psg.output;
  const uint32_t outputs = (uint32_t)output[0] | (uint32_t)output[1] << 8 | (uint32_t)output[2] << 16;
  const bool moved = outputs != last_outputs;

  last_outputs = outputs;

  return moved;
}

/* What is heard is the "3.5mm stereo socket for stereo sound output" [A],
   CPC6128 Service Manual, specification:
   https://archive.org/details/Amstrad_CPC6128_Service_Manual_1985_Amstrad_Consumer_Electronics_a,
   and the 664's in the same words [A], CPC664 Service Manual, specification,
   and the 464's, "3.5mm socket for stereo sound output" [A], CPC464 Service
   Manual p. 2 — its two sides, as cpc_sound_socket gives them, and not the loudspeaker,
   whose path through the machine's amplifier the core does not model. */
static void sound(int32_t levels[DESK_SOUND_CHANNELS]) {
  uint16_t left = 0, right = 0;

  cpc_sound_socket(&cpc, &left, &right);
  levels[0] = left;
  levels[1] = right;
}

/* The sync as of the last tick, kept between calls. The monitor holds the flag
   up for the length of the pulse and not an instant, so a frame is its rising
   edge and never its level. */
static bool retraced;

static uint32_t run(uint32_t limit) {
  for (uint32_t ticks = 0; ticks < limit; ticks++) {
    cpc_tick(&cpc);
    drive_worked = drive_worked || drive_at_work();
    desk_heard(sound_moved());

    if (cpc.reel_turning) {
      tape_run++;
    }

    const bool syncing = cpc.monitor.frame_retraced;
    const bool ended = syncing && !retraced;

    retraced = syncing;

    if (ended) {
      return ticks + 1;
    }
  }

  return limit;
}

/* One sample off the cable: the hardware colour code the Gate Array puts on
   it, decoded as the monitor decodes it. */
static uint32_t rgb(uint8_t colour_code) { return gate_array_rgb(colour_code); }

static uint8_t peek(uint16_t address) { return cpc_peek(&cpc, address); }

uint8_t *desk_amsdos(void) { return amsdos; }

/* The operating system is the image's first half and BASIC its second, which
 * goes in as upper ROM 0; a disc interface, soldered into the 664 and the
 * 6128 and plugged into a 464 as a DDI-1's, brings AMSDOS as upper ROM 7, the
 * 664's "IC204 TMM-23128P-1951 40015" [A], CPC664 Service Manual p. 21.
 *
 * With no monitor plugged in the machine runs on and draws into the void, so
 * the framebuffer is never written and no frame ever ends.
 *
 * The maker is the board's links as cpc_set_links takes them, which the
 * firmware names on its first line; cpc_init sets them back to Amstrad's.
 */
static void boot(uint32_t ram_size, uint8_t crtc_type, uint8_t manufacturer,
                 bool disc_interface) {
  const desk_machine_t machine = {.run = run,
                                  .sound = sound,
                                  .rgb = rgb,
                                  .peek = peek,
                                  .keyboard = &cpc.keyboard,
                                  .keyboard_lines = CPC_KEYBOARD_LINES,
                                  .framebuffer_width = CPC_FRAMEBUFFER_WIDTH,
                                  .framebuffer_height = CPC_FRAMEBUFFER_HEIGHT,
                                  .black = GATE_ARRAY_BLACK,
                                  .ticks_per_second = CPC_TICKS_PER_MILLISECOND * 1000,
                                  .ticks_per_frame = CPC_TICKS_PER_STANDARD_FRAME,
                                  .sound_channels = DESK_CPC_SOUND_CHANNELS};

  desk_stand(&machine);
  desk_blank_picture();
  /* cpc_init wipes the machine's own chips and not the store the host lends
     it, so a machine made again would wake inside the dead one's memory. Zero
     is a choice and not a figure: a real machine wakes in whatever its memory
     held, and a machine made here is made new. */
  memset(desk_ram_bytes, 0, sizeof desk_ram_bytes);
  cpc_init(&cpc, desk_ram_bytes, ram_size, desk_rom_bytes, crtc_type);
  cpc_set_links(&cpc, DESK_FIFTY_HZ, manufacturer);
  cpc_set_upper_rom(&cpc, 0, desk_rom_bytes + DESK_BASIC_AT);
  cpc_connect_monitor(&cpc, desk_framebuffer_bytes);

  if (disc_interface) {
    cpc_fit_disc_interface(&cpc, true);
    cpc_set_upper_rom(&cpc, 7, amsdos);
  }

  /* cpc_init clears the drive and the deck as it clears everything else, so
     the disc and the tape go back in behind it. */
  if (disc_interface && disc_in) {
    cpc_insert_disc(&cpc, DESK_DRIVE, &disc);
  }

  seat_tape();

  retraced = false;
  drive_worked = false;
  sound_moved();
}

/* A 464 has a disc interface only where a DDI-1's stands on its FLOPPY DISC
   edge connector, bringing AMSDOS as ROM "normally number #07" [A], SOFT
   158A, ch. 5:
   https://web.archive.org/web/20260121184155/https://cpcrulez.fr/codingBOOK_soft158a-ddi-1_firmware_0500.htm */
void desk_boot_cpc464(uint8_t manufacturer, bool disc_interface) {
  boot(DESK_CPC464_RAM_SIZE, DESK_CPC464_CRTC_TYPE, manufacturer, disc_interface);
}

void desk_boot_cpc664(uint8_t manufacturer) {
  boot(DESK_CPC664_RAM_SIZE, DESK_CPC664_CRTC_TYPE, manufacturer, true);
}

void desk_boot_cpc6128(uint8_t manufacturer) {
  boot(DESK_CPC6128_RAM_SIZE, DESK_CPC6128_CRTC_TYPE, manufacturer, true);
}

uint8_t *desk_disc(void) { return disc_image; }

uint32_t desk_disc_capacity(void) { return DESK_DISC_SIZE; }

/* The old disc comes out first, as a hand takes it out before offering the
 * drive another, so a refusal of any kind leaves the drive empty; and dsk_read
 * empties the floppy it refuses, which left mounted would be a medium with
 * nothing on it rather than an empty drive. */
bool desk_insert_disc(uint32_t length) {
  disc_problem = NULL;
  disc_in = false;
  cpc_insert_disc(&cpc, DESK_DRIVE, NULL);

  if (length > DESK_DISC_SIZE) {
    disc_problem = "the image is larger than the room a disc is given here";
    return false;
  }

  if (!dsk_read(&disc, disc_image, length, &disc_problem)) {
    return false;
  }

  cpc_insert_disc(&cpc, DESK_DRIVE, &disc);
  disc_in = true;
  return true;
}

void desk_eject_disc(void) {
  disc_in = false;
  cpc_insert_disc(&cpc, DESK_DRIVE, NULL);
}

bool desk_drive_in_use(void) {
  const bool worked = drive_worked;

  drive_worked = false;

  return worked;
}

/* Why the last disc offered was refused, or NULL when it was not. */
const char *desk_disc_problem(void) { return disc_problem; }

uint8_t *desk_tape(void) { return tape_image; }

uint32_t desk_tape_capacity(void) { return DESK_TAPE_SIZE; }

/* A tape comes in wound to its start, the old one out first, so a refusal
   leaves the deck empty. */
bool desk_insert_tape(uint32_t length) {
  tape_problem = NULL;
  tape_in = false;
  seat_tape();

  if (length > DESK_TAPE_SIZE) {
    tape_problem = "the image is larger than the room a tape is given here";
    return false;
  }

  if (!tzx_open(&tape_reader, tape_image, length, TAPE_READ_BY, &tape_problem)) {
    return false;
  }

  tape_length = length;
  pulse_cut_held = false;
  tape_insert(&deck, next_pulse, &tape_reader);
  tape_run = 0;
  tape_in = true;
  seat_tape();
  return true;
}

void desk_eject_tape(void) {
  tape_in = false;
  seat_tape();
}

void desk_engage_tape(bool engaged) {
  tape_engaged = engaged;
  seat_tape();
}

/* Why the last tape offered was refused, or NULL when it was not. */
const char *desk_tape_problem(void) { return tape_problem; }

/* How far the tape has passed the head, in milliseconds. */
double desk_tape_position(void) { return (double)tape_run / CPC_TICKS_PER_MILLISECOND; }

/* How long the tape plays to the end of what is recorded on it, read through
   once, in milliseconds. */
double desk_tape_recorded(void) {
  tzx_t walker;
  const char *problem = NULL;
  tape_pulse_t pulse;
  uint64_t ticks = 0;

  tzx_open(&walker, tape_image, tape_length, TAPE_READ_BY, &problem);

  while (tzx_next_pulse(&walker, &pulse)) {
    ticks += pulse.ticks;
  }

  return (double)ticks / CPC_TICKS_PER_MILLISECOND;
}

/* The reader plays forward only, so a tape wound to a place is read again
 * from its start, the pulses before the place passed over unplayed, as the
 * tape passes a head drawn back from it. */
void desk_wind_tape(double milliseconds) {
  const uint64_t to = (uint64_t)(milliseconds * CPC_TICKS_PER_MILLISECOND);
  const char *problem = NULL;
  tape_pulse_t pulse;
  uint64_t passed = 0;

  tzx_open(&tape_reader, tape_image, tape_length, TAPE_READ_BY, &problem);
  pulse_cut_held = false;

  while (passed < to && tzx_next_pulse(&tape_reader, &pulse)) {
    const uint64_t ends = passed + pulse.ticks;
    const bool inside = ends > to;

    if (inside) {
      pulse_cut.level = pulse.level;
      pulse_cut.ticks = (uint32_t)(ends - to);
      pulse_cut_held = true;
    }

    passed = ends;
  }

  tape_insert(&deck, next_pulse, &tape_reader);
  tape_run = to;
}
