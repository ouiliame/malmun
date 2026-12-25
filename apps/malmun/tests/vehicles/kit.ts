import engine from '../../src/engine/index';
import gazetteer from '../../src/places/gazetteer/index';
import streets from '../../src/world/streets/index';
import move from '../../src/move/index';
/** The city, its streets and everything that moves; the core's plain stand-ins answer for the rest, so these tests are only about movement. */
export const modules = [engine, gazetteer, streets, move];
