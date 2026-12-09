/*
 * spectrum.c — a 48K or a +2 on the desk: the machine that runs, the tape it
 * plays, and the sound it makes.
 */
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

#include "desk.h"
#include "spectrum.h"
#include "tape.h"
#include "tzx.h"
#include "ula.h"

typedef char spectrum_memory_fits[SPECTRUM_RAM_128K <= DESK_RAM_SIZE ? 1 : -1];
typedef char spectrum_firmware_fits[SPECTRUM_PLUS2_ROM_SIZE <= DESK_ROM_SIZE ? 1 : -1];
typedef char spectrum_raster_fits[SPECTRUM_LARGEST_FRAMEBUFFER <= DESK_FRAMEBUFFER_SIZE ? 1 : -1];

/* The loudspeaker a 48K holds, or what a +2 sends its television or gives at
   its SOUND socket. */
#define DESK_SPECTRUM_SOUND_CHANNELS 1

/* The beam is blanked to sample 0, brightness off over no colour. */
#define DESK_SPECTRUM_BLACK 0

static spectrum_t spectrum;

/* Whether the machine is heard at its SOUND socket, as a +2 is before a
   monitor, and not as spectrum_sound gives it. */
static bool heard_at_socket;

/* Whether the head is on a tape: the deck the machine is given holds one. A
   Spectrum has no motor line, so the tape plays from the moment PLAY puts the
   head on it. */
static bool reading;

static void insert_tape(tape_t *deck) {
  reading = deck != NULL && tape_loaded(deck);
  spectrum_insert_tape(&spectrum, deck);

  if (reading) {
    tape_play(deck);
  }
}

static bool in_48k_mode(const void *machine) { return spectrum_in_48k_mode(machine); }

/* The tape's line: the deck's level while one is given, and the EAR socket's
   while none is (spectrum.h). */
static bool tape_line(void) { return spectrum.tape != NULL ? tape_level(spectrum.tape) : spectrum.ear; }

/* What the sound moves with, as the last tick left it: the two bits of the
   ULA's last write that reach the speaker's pin, the tape's line, and the
   +2's sound chip's outputs, which a 48K holds at rest. */
static uint32_t last_bits;

static bool sound_moved(void) {
  const ula_t *ula = &spectrum.ula;
  const uint8_t *output = spectrum.psg.output;
  const uint32_t bits = (uint32_t)tape_line() << 2 | (uint32_t)ula->speaker << 1 |
                        (uint32_t)ula->microphone | (uint32_t)output[0] << 8 |
                        (uint32_t)output[1] << 16 | (uint32_t)output[2] << 24;
  const bool moved = bits != last_bits;

  last_bits = bits;

  return moved;
}

static void sound(int32_t levels[DESK_SOUND_CHANNELS]) {
  levels[0] = heard_at_socket ? spectrum_sound_socket(&spectrum) : spectrum_sound(&spectrum);
}

/* The sync as of the last tick, kept between calls. The monitor holds the flag
   up for the length of the pulse and not an instant, so a frame is its rising
   edge and never its level. */
static bool retraced;

static uint32_t run(uint32_t limit) {
  uint32_t turned = 0;

  for (uint32_t ticks = 0; ticks < limit; ticks++) {
    spectrum_tick(&spectrum);
    desk_heard(sound_moved());

    /* The tape runs on past the end of what is recorded on it, and stands
       only where its image marks a stop. */
    if (reading && !desk_tape_halted()) {
      turned++;
    }

    const bool syncing = spectrum.monitor.frame_retraced;
    const bool ended = syncing && !retraced;

    retraced = syncing;

    if (ended) {
      desk_tape_turned(turned);
      return ticks + 1;
    }
  }

  desk_tape_turned(turned);
  return limit;
}

static uint32_t rgb(uint8_t sample) { return ula_rgb(sample); }

static uint8_t peek(uint16_t address) { return spectrum_peek(&spectrum, address); }

/* spectrum_init wipes the machine's own chips and not the store the host
 * lends it, so a machine made again would wake inside the dead one's memory.
 * Zero is a choice and not a figure: a real Spectrum wakes in whatever its
 * memory held, and a machine made here is made new. */
static void boot(spectrum_model model, uint32_t ram_size) {
  memset(desk_ram_bytes, 0, sizeof desk_ram_bytes);
  spectrum_init(&spectrum, model, desk_ram_bytes, ram_size, desk_rom_bytes);

  const ula_frame *frame = &spectrum.ula.frame;
  const desk_machine_t machine = {
      .run = run,
      .sound = sound,
      .rgb = rgb,
      .peek = peek,
      .keyboard = &spectrum.keyboard,
      .keyboard_lines = SPECTRUM_HALF_ROWS,
      .framebuffer_width = (uint16_t)(frame->ticks_per_line * ULA_SAMPLES_PER_TICK),
      .framebuffer_height = frame->lines_per_frame,
      .black = DESK_SPECTRUM_BLACK,
      .ticks_per_second = spectrum_clock_hertz(&spectrum),
      .ticks_per_frame = frame->ticks_per_frame,
      .sound_channels = DESK_SPECTRUM_SOUND_CHANNELS,
      .tape_read_by = {.rules = TZX_SPECTRUM,
                       .clock_hertz = spectrum_clock_hertz(&spectrum),
                       .in_48k_mode = in_48k_mode,
                       .asked = &spectrum},
      .insert_tape = insert_tape,
  };

  desk_stand(&machine);
  desk_blank_picture();
  spectrum_connect_monitor(&spectrum, desk_framebuffer_bytes);
  desk_seat_tape();
  retraced = false;
  sound_moved();
}

/* Sinclair's, with its 48K, its 16K image at 0x0000. */
void desk_boot_spectrum48(void) {
  heard_at_socket = false;
  boot(SPECTRUM_48K, SPECTRUM_RAM_48K);
}

/* Amstrad's grey +2, with its 128K and its one chip of two ROMs, heard at its
   SOUND socket where it stands before a monitor. */
void desk_boot_spectrumplus2(bool before_monitor) {
  heard_at_socket = before_monitor;
  boot(SPECTRUM_PLUS2, SPECTRUM_RAM_128K);
}
