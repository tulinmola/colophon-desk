/*
 * desk.h — what the desk asks of whichever machine stands on it, and the
 * storage it lends that machine.
 */
#ifndef COLOPHON_DESK_DESK_H
#define COLOPHON_DESK_DESK_H

#include <stdbool.h>
#include <stdint.h>

#include "keyboard.h"
#include "tape.h"
#include "tzx.h"

/* The most any machine here holds: a 6128's 128K, and a +2's, of memory; a
   CPC's 32K image, and a +2's two ROMs, of firmware; and a CPC's raster, of
   picture. */
#define DESK_RAM_SIZE 0x20000
#define DESK_ROM_SIZE 0x8000
#define DESK_FRAMEBUFFER_SIZE (1024 * 312)

/* A CPC's socket's two sides; a Spectrum sounds on one. */
#define DESK_SOUND_CHANNELS 2

extern uint8_t desk_ram_bytes[DESK_RAM_SIZE];
extern uint8_t desk_rom_bytes[DESK_ROM_SIZE];
extern uint8_t desk_framebuffer_bytes[DESK_FRAMEBUFFER_SIZE];

typedef struct {
  /* Runs to the end of the frame standing, at most this many ticks, and
     answers how many it ran; after each it tells desk_heard. */
  uint32_t (*run)(uint32_t limit);
  /* The levels the last tick left the machine sounding at, a channel each,
     in tenths of a millivolt. */
  void (*sound)(int32_t levels[DESK_SOUND_CHANNELS]);
  uint32_t (*rgb)(uint8_t sample); /* one sample, as 0xRRGGBB */
  /* A byte as the processor would read it there now. */
  uint8_t (*peek)(uint16_t address);
  keyboard_t *keyboard;
  uint8_t keyboard_lines;
  uint16_t framebuffer_width;
  uint16_t framebuffer_height;
  /* The sample a tube shows where the beam has not yet been. */
  uint8_t black;
  uint32_t ticks_per_second;
  uint32_t ticks_per_frame;
  uint32_t sound_channels;
  /* Whose rules and clock its tapes are read by (tzx.h). */
  tzx_machine tape_read_by;
  /* Puts the deck in the machine, or takes it out with NULL. */
  void (*insert_tape)(tape_t *deck);
} desk_machine_t;

/* The machine just booted, which answers every call from here on. */
void desk_stand(const desk_machine_t *machine);

void desk_blank_picture(void);

/* After every tick: whether what the machine sounds moved on it, which a
   machine says more cheaply than its levels can be asked for. */
void desk_heard(bool moved);

/* Gives the machine the deck as it stands; owed after a boot too, whose init
   cleared it, as a tape in the deck stays in it while the power is off. */
void desk_seat_tape(void);

/* At the end of every run: on how many of its ticks the tape moved past the
   head. */
void desk_tape_turned(uint32_t ticks);

/* Whether the tape stopped where its image marks a stop, the head still on
   it. */
bool desk_tape_halted(void);

#endif
