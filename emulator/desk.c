/*
 * desk.c — what the desk asks of whichever machine was last booted: the frame
 * it has just finished drawing, its keys, the sound it makes, and the tape in
 * its deck.
 */
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

#include "desk.h"
#include "keyboard.h"
#include "resampler.h"

uint8_t desk_ram_bytes[DESK_RAM_SIZE];
uint8_t desk_rom_bytes[DESK_ROM_SIZE];
uint8_t desk_framebuffer_bytes[DESK_FRAMEBUFFER_SIZE];

typedef char desk_sound_fits[DESK_SOUND_CHANNELS <= RESAMPLER_CHANNELS ? 1 : -1];

static desk_machine_t standing;

void desk_stand(const desk_machine_t *machine) { standing = *machine; }

uint8_t *desk_rom(void) { return desk_rom_bytes; }

/* The beam paints only where it passes, and a tube switched on is dark where
 * it has not yet been. */
void desk_blank_picture(void) {
  const uint32_t size = (uint32_t)standing.framebuffer_width * standing.framebuffer_height;

  memset(desk_framebuffer_bytes, standing.black, size);
}

uint8_t *desk_framebuffer(void) { return desk_framebuffer_bytes; }

uint16_t desk_framebuffer_width(void) { return standing.framebuffer_width; }

uint16_t desk_framebuffer_height(void) { return standing.framebuffer_height; }

/* The board's clock, and the frame its machine draws. On a CPC the second is
   a convention and not an invariant — the CRTC's frame is whatever its
   registers say — which is why it is only ever the slack a caller adds to a
   limit, and never a promise about when a frame ends. */
uint32_t desk_ticks_per_second(void) { return standing.ticks_per_second; }

uint32_t desk_ticks_per_frame(void) { return standing.ticks_per_frame; }

/* The frame is whole in the framebuffer at the moment the beam is parked,
 * and the rest of the sync then paints over its first lines, so a caller
 * reads the picture here and not later. A limit reached on the same tick as
 * a retrace cannot be told from one that ran out, which is why callers give
 * a frame of slack rather than asking for exactly one. */
uint32_t desk_run_until_retrace(uint32_t limit) { return standing.run(limit); }

/* One sample off the cable, as 0xRRGGBB, as the machine's own chip decodes
   it. */
uint32_t desk_rgb(uint8_t sample) { return standing.rgb(sample); }

uint8_t desk_peek(uint16_t address) { return standing.peek(address); }

void desk_press(uint8_t key) { keyboard_press(standing.keyboard, key); }

void desk_release(uint8_t key) { keyboard_release(standing.keyboard, key); }

void desk_release_all(void) { keyboard_release_all(standing.keyboard); }

uint8_t desk_keyboard_lines(void) { return standing.keyboard_lines; }

/* Room for the longest run a page hears between two calls to desk_hear: the
   80ms it may owe and a frame past them, at a device's 192kHz and more. What
   comes past the end is dropped. */
#define DESK_SOUND_FRAMES 32768

/* The resampler is the host's, never the machine's, and is started afresh
   each time the machine is listened to. */
static bool listening;
static resampler_t resampler;
static uint32_t ticks_unheard; /* heard, and not yet run through the resampler */
static float sound_samples[DESK_SOUND_FRAMES * DESK_SOUND_CHANNELS];
static uint32_t sound_frames;

static void run_sound(uint32_t clocks) {
  float *room = sound_samples + (size_t)sound_frames * standing.sound_channels;
  const size_t capacity = DESK_SOUND_FRAMES - (size_t)sound_frames;

  sound_frames += (uint32_t)resampler_run(&resampler, clocks, room, capacity);
}

/* A level is laid down at the tick it changed on, and the ticks between two
   changes are run through at once. */
void desk_heard(bool moved) {
  if (!listening) {
    return;
  }

  if (moved) {
    int32_t levels[DESK_SOUND_CHANNELS] = {0};

    standing.sound(levels);
    run_sound(ticks_unheard);
    ticks_unheard = 0;

    for (uint32_t channel = 0; channel < standing.sound_channels; channel++) {
      resampler_change(&resampler, (int)channel, levels[channel]);
    }
  }

  ticks_unheard++;
}

/* The kernel takes the milliseconds resampler.h warns of to make, so it is
 * made once, as the machine is first made, and never while frames are drawn;
 * the rate is set by whoever listens. */
void desk_make_resampler(void) {
  resampler_init(&resampler, (int)standing.sound_channels, 1.0);
}

uint32_t desk_sound_channels(void) { return standing.sound_channels; }

/* Heard from now on, at the rate given in samples a second, starting from the
 * levels the machine stands at. */
void desk_listen(double rate) {
  int32_t levels[DESK_SOUND_CHANNELS] = {0};

  resampler_restart(&resampler);
  resampler_set_ratio(&resampler, rate / standing.ticks_per_second);
  standing.sound(levels);

  for (uint32_t channel = 0; channel < standing.sound_channels; channel++) {
    resampler_start_at(&resampler, (int)channel, levels[channel]);
  }

  ticks_unheard = 0;
  sound_frames = 0;
  listening = true;
}

void desk_stop_listening(void) { listening = false; }

/* A rate nudged while listening, by a page keeping its sound card fed. */
void desk_set_listening_rate(double rate) {
  resampler_set_ratio(&resampler, rate / standing.ticks_per_second);
}

/* How many samples have been heard since the last call, a machine's channels
 * interleaved, finishing what the ticks heard so far can finish. They stand at
 * desk_sound until the next call. */
uint32_t desk_hear(void) {
  run_sound(ticks_unheard);
  ticks_unheard = 0;

  const uint32_t frames = sound_frames;

  sound_frames = 0;

  return frames * standing.sound_channels;
}

float *desk_sound(void) { return sound_samples; }

/* The largest of the 3,536 images in archive.org's collection of CPC tapes is
   747K [E]: https://archive.org/details/amstrad-cpc-cdt-collection, and of 346
   drawn at random from the tapes ZXDB lists for the Spectrum, 300K [E]:
   https://github.com/zxdb/ZXDB */
#define DESK_TAPE_SIZE 0x100000

/* The image is borrowed where it lies, as a disc's is, and is written over
   only on the way into desk_insert_tape, with no tick run in between. A tape
   outlives the machine, as a disc does. */
static uint8_t tape_image[DESK_TAPE_SIZE];
static uint32_t tape_length;
static tzx_t tape_reader;
static tape_t deck;
static const char *tape_problem;
static bool tape_in;

/* PLAY down and PAUSE up: the head is on the tape. With PLAY up it is drawn
   back and reads nothing, and the machine is given drawn_back, an empty deck,
   rather than none: a CPC turns its reel only while it holds a deck (cpc.c),
   as a recorder's motor runs through REM whatever key is down. */
static bool tape_engaged;
static tape_t drawn_back;

/* How far the tape has passed the head since its start, in the board's
   ticks. A tape runs on past the end of what is recorded on it. */
static uint64_t tape_run;

/* A tape wound to a place inside a pulse is held at that pulse's level for
   what is left of it, before the reader is asked for the next. */
static tape_pulse_t pulse_cut;
static bool pulse_cut_held;

static bool tape_halted;

/* The reader says there is no next pulse both where its image marks a stop
   and at its end, and only a stop leaves blocks behind it. */
static bool stopped_short(const tzx_t *reader) { return reader->block_at < reader->image_length; }

static bool next_pulse(void *reader, tape_pulse_t *pulse) {
  if (pulse_cut_held) {
    pulse_cut_held = false;
    *pulse = pulse_cut;
    return true;
  }

  if (tzx_next_pulse(reader, pulse)) {
    return true;
  }

  tape_halted = stopped_short(reader);
  return false;
}

static bool pulse_past_stops(tzx_t *reader, tape_pulse_t *pulse) {
  while (!tzx_next_pulse(reader, pulse)) {
    if (!stopped_short(reader)) {
      return false;
    }
  }

  return true;
}

void desk_seat_tape(void) {
  tape_t *const under_head = tape_engaged ? &deck : &drawn_back;

  tape_halted = false;
  standing.insert_tape(tape_in ? under_head : NULL);
}

void desk_tape_turned(uint32_t ticks) { tape_run += ticks; }

bool desk_tape_halted(void) { return tape_halted; }

uint8_t *desk_tape(void) { return tape_image; }

uint32_t desk_tape_capacity(void) { return DESK_TAPE_SIZE; }

/* A tape comes in wound to its start, the old one out first, so a refusal
   leaves the deck empty. */
bool desk_insert_tape(uint32_t length) {
  tape_problem = NULL;
  tape_in = false;
  desk_seat_tape();

  if (length > DESK_TAPE_SIZE) {
    tape_problem = "the image is larger than the room a tape is given here";
    return false;
  }

  if (!tzx_open(&tape_reader, tape_image, length, standing.tape_read_by, &tape_problem)) {
    return false;
  }

  tape_length = length;
  pulse_cut_held = false;
  tape_insert(&deck, next_pulse, &tape_reader);
  tape_run = 0;
  tape_in = true;
  desk_seat_tape();
  return true;
}

void desk_eject_tape(void) {
  tape_in = false;
  desk_seat_tape();
}

void desk_engage_tape(bool engaged) {
  tape_engaged = engaged;
  desk_seat_tape();
}

/* Why the last tape offered was refused, or NULL when it was not. */
const char *desk_tape_problem(void) { return tape_problem; }

static double ticks_per_millisecond(void) { return standing.ticks_per_second / 1000.0; }

/* How far the tape has passed the head, in milliseconds. */
double desk_tape_position(void) { return (double)tape_run / ticks_per_millisecond(); }

/* How long the tape plays to the end of what is recorded on it, read through
   once, in milliseconds. */
double desk_tape_recorded(void) {
  tzx_t walker;
  const char *problem = NULL;
  tape_pulse_t pulse;
  uint64_t ticks = 0;

  tzx_open(&walker, tape_image, tape_length, standing.tape_read_by, &problem);

  while (pulse_past_stops(&walker, &pulse)) {
    ticks += pulse.ticks;
  }

  return (double)ticks / ticks_per_millisecond();
}

/* The reader plays forward only, so a tape wound to a place is read again
 * from its start, the pulses before the place passed over unplayed, as the
 * tape passes a head drawn back from it. */
void desk_wind_tape(double milliseconds) {
  const uint64_t to = (uint64_t)(milliseconds * ticks_per_millisecond() + 0.5);
  const char *problem = NULL;
  tape_pulse_t pulse;
  uint64_t passed = 0;

  tzx_open(&tape_reader, tape_image, tape_length, standing.tape_read_by, &problem);
  pulse_cut_held = false;

  while (passed < to && pulse_past_stops(&tape_reader, &pulse)) {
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
