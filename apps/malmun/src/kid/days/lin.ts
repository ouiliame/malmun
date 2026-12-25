import { CAST } from '../cast';
import { ID, type Role } from '../contract';
/** The child who comes in the second week, from Hai Phong, with fewer Korean words than you have. She joins the cast by being added to its two lists,
 *  so that names over heads, timetables and errands know her like everybody else. Until she arrives she is 'gone'. */
export const LIN = 'p:kid.lin' as const, LIN_ROLE = 'lin' as Role;
Object.assign(ID, { lin: LIN }); Object.assign(CAST, { lin: { family: '응우옌', given: '린', latin: 'Nguyen Linh', sex: 'f', age: 5.2, look: 1520, temper: { warm: 0.7, calm: 0.2, curious: 0.9 }, call: ['린', 'Linh'] } });
