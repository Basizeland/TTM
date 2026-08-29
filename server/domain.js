import { z } from 'zod';

const id = z.string().trim().min(1).max(100);
const optionalText = z.string().trim().max(5000).optional();
const dateValue = z.union([z.string().datetime(), z.date()]);

const ownerSchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  phone: z.string().trim().max(50).optional(),
  email: z.string().trim().max(200).optional(),
  notes: optionalText,
}).strict();

const pricingSchema = z.object({
  retailPrice: z.number().nonnegative().optional(),
  costPrice: z.number().nonnegative().optional(),
  waterLabourCost: z.number().nonnegative(),
  markupPercent: z.number().nonnegative(),
}).strict();

// Photo files live on disk under DATA_DIR/photos; state stores references.
const photoId = z.string().regex(/^[0-9a-fA-F-]{36}\.(jpg|png|webp)$/);

const fishPhotoSchema = z.object({
  id: photoId,
  addedDate: dateValue,
}).strict();

const observationSchema = z.object({
  id,
  date: dateValue,
  text: z.string().trim().min(1).max(2000),
  byUserId: id.optional(),
  byUsername: z.string().trim().max(100).optional(),
}).strict();

const fishSchema = z.object({
  id,
  species: z.string().trim().min(1).max(200),
  quantity: z.number().int().nonnegative(),
  initialQuantity: z.number().int().positive().optional(),
  ownerId: id,
  notes: optionalText,
  status: z.enum(['alive', 'deceased', 'sold', 'pickedUp']),
  pricing: pricingSchema.optional(),
  isPaid: z.boolean(),
  addedDate: dateValue.optional(),
  soldDate: dateValue.optional(),
  soldPrice: z.number().nonnegative().optional(),
  pickedUpDate: dateValue.optional(),
  holdingSince: dateValue.optional(),  // set when quarantine ends in the post-QT holding tank
  photos: z.array(fishPhotoSchema).max(12).optional(),
}).strict();

const transferOutcomeSchema = z.object({
  fishId: id,
  outcome: z.enum(['pickedUp', 'holding']),
}).strict();

const fishSpeciesSchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  difficulty: z.enum(['easy', 'moderate', 'difficult', 'expert']),
  notes: optionalText,
  retailPrice: z.number().nonnegative().optional(),
  costPrice: z.number().nonnegative().optional(),
  waterLabourCost: z.number().nonnegative().optional(),
  markupPercent: z.number().nonnegative().optional(),
}).strict();

const tubSchema = z.object({
  id,
  name: z.string().trim().min(1).max(100),
  fishIds: z.array(id),
}).strict();

const transferSchema = z.object({
  id,
  scheduledDate: dateValue,
  completedDate: dateValue.optional(),
  actualStartDate: dateValue.optional(),
  status: z.enum(['pending', 'completed', 'overdue']),
  notes: optionalText,
  hydrogenPeroxideBath: z.boolean(),
  sourceTubId: id.optional(),
  destinationTubId: id.optional(),
  movements: z.array(z.object({
    fishId: id,
    sourceTubId: id.optional(),
    destinationTubId: id,
  }).strict()).optional(),
  outcomes: z.array(transferOutcomeSchema).optional(),
  completedByUserId: id.optional(),
  checklist: z.object({
    destinationReady: z.boolean(),
    parametersMatched: z.boolean(),
    equipmentReady: z.boolean(),
  }).strict().optional(),
}).strict();

const sessionSchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  startDate: dateValue,
  transferIntervalHours: z.number().int().min(24).max(168),
  totalTransfers: z.number().int().min(2).max(10),
  transfers: z.array(transferSchema).min(2).max(10),
  tubs: z.array(tubSchema).min(1).max(50),
  fishIds: z.array(id),
  status: z.enum(['active', 'completed', 'cancelled']),
  notes: optionalText,
  observations: z.array(observationSchema).max(500).optional(),
}).strict();

const mortalitySchema = z.object({
  id,
  fishId: id,
  sessionId: id.optional(),
  species: z.string().trim().min(1).max(200),
  ownerId: id,
  quantity: z.number().int().positive(),
  date: dateValue,
  tubId: id.optional(),
  notes: optionalText,
}).strict();

export const appStateSchema = z.object({
  owners: z.array(ownerSchema),
  fish: z.array(fishSchema),
  sessions: z.array(sessionSchema),
  mortalityLog: z.array(mortalitySchema),
  fishSpecies: z.array(fishSpeciesSchema).default([]),
}).strict();

const entityAction = (type, payload) => z.object({ type: z.literal(type), payload }).strict();

export const actionSchema = z.discriminatedUnion('type', [
  entityAction('ADD_OWNER', ownerSchema),
  entityAction('UPDATE_OWNER', ownerSchema),
  entityAction('DELETE_OWNER', id),
  entityAction('ADD_FISH', fishSchema),
  entityAction('UPDATE_FISH', fishSchema),
  entityAction('DELETE_FISH', id),
  entityAction('MARK_FISH_SOLD', z.object({
    fishId: id,
    soldDate: dateValue,
    soldPrice: z.number().nonnegative().optional(),
  }).strict()),
  entityAction('UNMARK_FISH_SOLD', id),
  entityAction('MARK_FISH_PICKED_UP', z.object({
    fishId: id,
    pickedUpDate: dateValue,
  }).strict()),
  entityAction('UNMARK_FISH_PICKED_UP', id),
  entityAction('TOGGLE_FISH_PAID', id),
  entityAction('IMPORT_FISH', z.object({
    owners: z.array(ownerSchema).max(100),
    fish: z.array(fishSchema).min(1).max(500),
  }).strict()),
  entityAction('ADD_SESSION', sessionSchema),
  entityAction('RESCHEDULE_SESSION', z.object({
    sessionId: id,
    startDate: dateValue,
  }).strict()),
  entityAction('CANCEL_SESSION', id),
  entityAction('ADD_SESSION_NOTE', z.object({
    sessionId: id,
    note: observationSchema.omit({ byUserId: true, byUsername: true }),
  }).strict()),
  entityAction('ADD_FISH_PHOTO', z.object({
    fishId: id,
    photo: fishPhotoSchema,
  }).strict()),
  entityAction('REMOVE_FISH_PHOTO', z.object({
    fishId: id,
    photoId,
  }).strict()),
  entityAction('DELETE_SESSION', id),
  entityAction('ASSIGN_FISH_TO_TUB', z.object({
    sessionId: id,
    fishId: id,
    tubId: id.nullable(),
  }).strict()),
  // Intermediate transfers record tub-to-tub movements with a completed prep
  // checklist. The FINAL transfer instead records per-fish exit outcomes
  // (picked up by the customer, or moved to the post-QT holding tank).
  entityAction('COMPLETE_TRANSFER', z.object({
    sessionId: id,
    transferId: id,
    actualStartDate: dateValue,
    movements: z.array(z.object({
      fishId: id,
      sourceTubId: id,
      destinationTubId: id,
    }).strict()).min(1).optional(),
    outcomes: z.array(transferOutcomeSchema).min(1).optional(),
    notes: optionalText,
    checklist: z.object({
      destinationReady: z.literal(true),
      parametersMatched: z.literal(true),
      equipmentReady: z.literal(true),
    }).strict().optional(),
  }).strict()),
  entityAction('ADD_FISH_TO_SESSION', z.object({ sessionId: id, fishId: id }).strict()),
  entityAction('REMOVE_FISH_FROM_SESSION', z.object({ sessionId: id, fishId: id }).strict()),
  entityAction('RECORD_MORTALITY', mortalitySchema),
  entityAction('DELETE_MORTALITY_LOG', id),
  entityAction('ADD_FISH_SPECIES', fishSpeciesSchema),
  entityAction('UPDATE_FISH_SPECIES', fishSpeciesSchema),
  entityAction('DELETE_FISH_SPECIES', id),
]);

const managerOnly = new Set([
  'ADD_OWNER', 'UPDATE_OWNER', 'DELETE_OWNER',
  'UPDATE_SESSION',
  'DELETE_FISH', 'DELETE_SESSION', 'CANCEL_SESSION', 'DELETE_MORTALITY_LOG',
  'ADD_FISH_SPECIES', 'UPDATE_FISH_SPECIES', 'DELETE_FISH_SPECIES',
  'IMPORT_FISH', // bulk import may create owners
]);

export function roleCanRunAction(role, actionType) {
  if (role === 'admin' || role === 'manager') return true;
  if (role === 'viewer') return false;
  return role === 'technician' && !managerOnly.has(actionType);
}

export class DomainError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function assertUniqueIds(items, label) {
  const ids = items.map((item) => item.id);
  if (new Set(ids).size !== ids.length) throw new DomainError(`Duplicate ${label} IDs`);
}

export function validateStateIntegrity(state) {
  assertUniqueIds(state.owners, 'owner');
  assertUniqueIds(state.fish, 'fish');
  assertUniqueIds(state.sessions, 'session');
  assertUniqueIds(state.mortalityLog, 'mortality');
  assertUniqueIds(state.fishSpecies, 'fish species');
  const ownerIds = new Set(state.owners.map((owner) => owner.id));
  const fishIds = new Set(state.fish.map((fish) => fish.id));
  const activeEnrollments = new Set();
  for (const fish of state.fish) {
    if (!ownerIds.has(fish.ownerId)) throw new DomainError(`Fish ${fish.id} references a missing owner`);
  }
  for (const session of state.sessions) {
    assertUniqueIds(session.transfers, `transfer in session ${session.id}`);
    assertUniqueIds(session.tubs, `tub in session ${session.id}`);
    if (session.totalTransfers !== session.transfers.length) throw new DomainError(`Session ${session.id} transfer count is inconsistent`);
    if (new Set(session.fishIds).size !== session.fishIds.length) throw new DomainError(`Session ${session.id} contains duplicate fish`);
    for (const fishId of session.fishIds) {
      if (!fishIds.has(fishId)) throw new DomainError(`Session ${session.id} references missing fish ${fishId}`);
      if (session.status === 'active') {
        if (activeEnrollments.has(fishId)) throw new DomainError(`Fish ${fishId} is enrolled in multiple active sessions`);
        activeEnrollments.add(fishId);
      }
    }
    const assigned = new Set();
    for (const tub of session.tubs) {
      for (const fishId of tub.fishIds) {
        if (!session.fishIds.includes(fishId)) throw new DomainError(`Tub ${tub.id} contains fish outside its session`);
        if (assigned.has(fishId)) throw new DomainError(`Fish ${fishId} is assigned to multiple tubs`);
        assigned.add(fishId);
      }
    }
    if (session.status === 'completed' && session.transfers.some((transfer) => transfer.status !== 'completed')) {
      throw new DomainError(`Completed session ${session.id} has incomplete transfers`);
    }
  }
  return state;
}

function requireEntity(items, entityId, label) {
  const entity = items.find((item) => item.id === entityId);
  if (!entity) throw new DomainError(`${label} not found`, 404);
  return entity;
}

function addUnique(items, value, label) {
  if (items.some((item) => item.id === value.id)) throw new DomainError(`${label} already exists`, 409);
  return [...items, value];
}

function replaceExisting(items, value, label) {
  requireEntity(items, value.id, label);
  return items.map((item) => item.id === value.id ? value : item);
}

export function applyAction(state, action, actor) {
  const next = structuredClone(state);
  switch (action.type) {
    case 'ADD_OWNER':
      next.owners = addUnique(next.owners, action.payload, 'Owner');
      break;
    case 'UPDATE_OWNER':
      next.owners = replaceExisting(next.owners, action.payload, 'Owner');
      break;
    case 'DELETE_OWNER':
      if (next.fish.some((fish) => fish.ownerId === action.payload)) throw new DomainError('Owner has fish records', 409);
      next.owners = next.owners.filter((owner) => owner.id !== action.payload);
      break;
    case 'ADD_FISH': {
      requireEntity(next.owners, action.payload.ownerId, 'Owner');
      const fish = { ...action.payload, initialQuantity: action.payload.initialQuantity ?? action.payload.quantity };
      next.fish = addUnique(next.fish, fish, 'Fish');
      break;
    }
    case 'UPDATE_FISH': {
      requireEntity(next.owners, action.payload.ownerId, 'Owner');
      const existing = requireEntity(next.fish, action.payload.id, 'Fish');
      const hasSessionHistory = next.sessions.some((session) => session.fishIds.includes(existing.id)) ||
        next.mortalityLog.some((log) => log.fishId === existing.id);
      next.fish = replaceExisting(next.fish, {
        ...action.payload,
        initialQuantity: existing.initialQuantity ?? existing.quantity,
        quantity: hasSessionHistory ? existing.quantity : action.payload.quantity,
        status: existing.status,
        species: hasSessionHistory ? existing.species : action.payload.species,
        ownerId: hasSessionHistory ? existing.ownerId : action.payload.ownerId,
        addedDate: existing.addedDate ?? action.payload.addedDate,
        soldDate: existing.soldDate,
        soldPrice: existing.soldPrice,
        pickedUpDate: existing.pickedUpDate,
        holdingSince: existing.holdingSince,
        photos: existing.photos,
      }, 'Fish');
      break;
    }
    case 'MARK_FISH_SOLD': {
      const fish = requireEntity(next.fish, action.payload.fishId, 'Fish');
      if (fish.status !== 'alive') throw new DomainError('Only living fish can be sold', 409);
      fish.status = 'sold';
      fish.soldDate = action.payload.soldDate;
      fish.soldPrice = action.payload.soldPrice;
      fish.isPaid = true;
      // Sold fish leave any active session
      for (const session of next.sessions) {
        if (session.status !== 'active') continue;
        session.fishIds = session.fishIds.filter((fishId) => fishId !== fish.id);
        for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== fish.id);
      }
      break;
    }
    case 'UNMARK_FISH_SOLD': {
      const fish = requireEntity(next.fish, action.payload, 'Fish');
      if (fish.status !== 'sold') throw new DomainError('Fish is not marked as sold', 409);
      fish.status = 'alive';
      delete fish.soldDate;
      delete fish.soldPrice;
      break;
    }
    case 'MARK_FISH_PICKED_UP': {
      const fish = requireEntity(next.fish, action.payload.fishId, 'Fish');
      if (fish.status !== 'alive') throw new DomainError('Only living fish can be picked up', 409);
      fish.status = 'pickedUp';
      fish.pickedUpDate = action.payload.pickedUpDate;
      // Picked-up fish leave any active session
      for (const session of next.sessions) {
        if (session.status !== 'active') continue;
        session.fishIds = session.fishIds.filter((fishId) => fishId !== fish.id);
        for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== fish.id);
      }
      break;
    }
    case 'UNMARK_FISH_PICKED_UP': {
      const fish = requireEntity(next.fish, action.payload, 'Fish');
      if (fish.status !== 'pickedUp') throw new DomainError('Fish is not marked as picked up', 409);
      fish.status = 'alive';
      delete fish.pickedUpDate;
      break;
    }
    case 'TOGGLE_FISH_PAID': {
      const fish = requireEntity(next.fish, action.payload, 'Fish');
      fish.isPaid = !fish.isPaid;
      break;
    }
    case 'IMPORT_FISH': {
      for (const owner of action.payload.owners) {
        next.owners = addUnique(next.owners, owner, 'Owner');
      }
      for (const fish of action.payload.fish) {
        requireEntity(next.owners, fish.ownerId, 'Owner');
        if (fish.status !== 'alive') throw new DomainError('Imported fish must be alive');
        if (fish.quantity < 1) throw new DomainError('Imported fish need a positive quantity');
        next.fish = addUnique(next.fish, {
          ...fish,
          initialQuantity: fish.initialQuantity ?? fish.quantity,
        }, 'Fish');
      }
      break;
    }
    case 'DELETE_FISH':
      if (next.sessions.some((session) => session.fishIds.includes(action.payload))) throw new DomainError('Fish has session history', 409);
      next.fish = next.fish.filter((fish) => fish.id !== action.payload);
      break;
    case 'ADD_SESSION':
      if (action.payload.observations?.length) {
        throw new DomainError('New sessions must begin without observations');
      }
      if (action.payload.status !== 'active' || action.payload.transfers.some((transfer) =>
        transfer.status !== 'pending' ||
        transfer.completedDate || transfer.actualStartDate || transfer.completedByUserId ||
        transfer.movements || transfer.checklist || transfer.sourceTubId || transfer.destinationTubId
      )) {
        throw new DomainError('New sessions must begin active with pending, uncompleted transfers');
      }
      for (const fishId of action.payload.fishIds) {
        const fish = requireEntity(next.fish, fishId, 'Fish');
        if (fish.status !== 'alive') throw new DomainError('Only living fish can enter a session');
        if (next.sessions.some((session) => session.status === 'active' && session.fishIds.includes(fishId))) {
          throw new DomainError('Fish is already in an active session', 409);
        }
        delete fish.holdingSince; // back into quarantine
      }
      next.sessions = addUnique(next.sessions, action.payload, 'Session');
      break;
    case 'RESCHEDULE_SESSION': {
      // Sessions are often set up ahead of time; the real start can differ.
      // Rescheduling recomputes every transfer, so it is only allowed while
      // none have been completed yet.
      const session = requireEntity(next.sessions, action.payload.sessionId, 'Session');
      if (session.status !== 'active') throw new DomainError('Only active sessions can be rescheduled', 409);
      if (session.transfers.some((transfer) => transfer.status === 'completed')) {
        throw new DomainError('Sessions with completed transfers cannot be rescheduled', 409);
      }
      const startMs = new Date(action.payload.startDate).getTime();
      if (!Number.isFinite(startMs)) throw new DomainError('Invalid start date');
      session.startDate = action.payload.startDate;
      session.transfers.forEach((transfer, index) => {
        transfer.scheduledDate = new Date(startMs + session.transferIntervalHours * (index + 1) * 3_600_000).toISOString();
      });
      break;
    }
    case 'CANCEL_SESSION': {
      const session = requireEntity(next.sessions, action.payload, 'Session');
      if (session.status !== 'active') throw new DomainError('Only active sessions can be cancelled', 409);
      // The record is preserved; fish become available again because only
      // active sessions block enrollment.
      session.status = 'cancelled';
      break;
    }
    case 'ADD_SESSION_NOTE': {
      const session = requireEntity(next.sessions, action.payload.sessionId, 'Session');
      const observations = session.observations ?? [];
      if (observations.some((entry) => entry.id === action.payload.note.id)) {
        throw new DomainError('Observation already exists', 409);
      }
      session.observations = [...observations, {
        ...action.payload.note,
        byUserId: actor.id,
        ...(actor.username ? { byUsername: actor.username } : {}),
      }];
      break;
    }
    case 'ADD_FISH_PHOTO': {
      const fish = requireEntity(next.fish, action.payload.fishId, 'Fish');
      const photos = fish.photos ?? [];
      if (photos.length >= 12) throw new DomainError('A fish can hold at most 12 photos', 409);
      if (photos.some((photo) => photo.id === action.payload.photo.id)) {
        throw new DomainError('Photo already attached', 409);
      }
      fish.photos = [...photos, action.payload.photo];
      break;
    }
    case 'REMOVE_FISH_PHOTO': {
      const fish = requireEntity(next.fish, action.payload.fishId, 'Fish');
      fish.photos = (fish.photos ?? []).filter((photo) => photo.id !== action.payload.photoId);
      if (fish.photos.length === 0) delete fish.photos;
      break;
    }
    case 'ASSIGN_FISH_TO_TUB': {
      const session = requireEntity(next.sessions, action.payload.sessionId, 'Session');
      if (!session.fishIds.includes(action.payload.fishId)) throw new DomainError('Fish is not in the session', 409);
      for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== action.payload.fishId);
      if (action.payload.tubId) {
        const destination = requireEntity(session.tubs, action.payload.tubId, 'Tub');
        destination.fishIds.push(action.payload.fishId);
      }
      break;
    }
    case 'DELETE_SESSION':
      if (next.mortalityLog.some((log) => log.sessionId === action.payload)) throw new DomainError('Session has mortality history', 409);
      next.sessions = next.sessions.filter((session) => session.id !== action.payload);
      break;
    case 'COMPLETE_TRANSFER': {
      const session = requireEntity(next.sessions, action.payload.sessionId, 'Session');
      if (session.status !== 'active') throw new DomainError('Only active sessions can complete transfers', 409);
      const transfer = requireEntity(session.transfers, action.payload.transferId, 'Transfer');
      const nextTransfer = session.transfers.find((item) => item.status !== 'completed');
      if (nextTransfer?.id !== transfer.id) throw new DomainError('Transfers must be completed in order', 409);

      const isFinalTransfer = session.transfers[session.transfers.length - 1].id === transfer.id;
      const expectedFishIds = [...session.fishIds].sort();
      const assertCoversEverySessionFish = (fishIds, message) => {
        const sorted = [...fishIds].sort();
        if (new Set(sorted).size !== sorted.length ||
            expectedFishIds.length !== sorted.length ||
            expectedFishIds.some((fishId, index) => fishId !== sorted[index])) {
          throw new DomainError(message);
        }
      };

      if (isFinalTransfer) {
        // The final transfer ends quarantine: each fish is either picked up by
        // its customer or moved to the post-QT holding tank.
        if (!action.payload.outcomes) throw new DomainError('The final transfer records exit outcomes, not tub movements');
        if (action.payload.movements) throw new DomainError('The final transfer cannot include tub movements');
        assertCoversEverySessionFish(
          action.payload.outcomes.map((outcome) => outcome.fishId),
          'Every session fish needs exactly one exit outcome'
        );
        for (const outcome of action.payload.outcomes) {
          const fish = requireEntity(next.fish, outcome.fishId, 'Fish');
          if (fish.status !== 'alive') throw new DomainError('Only living fish can exit quarantine', 409);
          if (outcome.outcome === 'pickedUp') {
            fish.status = 'pickedUp';
            fish.pickedUpDate = action.payload.actualStartDate;
          } else {
            fish.holdingSince = action.payload.actualStartDate;
          }
          for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== outcome.fishId);
        }
        transfer.outcomes = action.payload.outcomes;
      } else {
        if (!action.payload.movements) throw new DomainError('Intermediate transfers require tub movements');
        if (action.payload.outcomes) throw new DomainError('Only the final transfer records exit outcomes');
        if (!action.payload.checklist) throw new DomainError('Intermediate transfers require the preparation checklist');
        assertCoversEverySessionFish(
          action.payload.movements.map((movement) => movement.fishId),
          'Every session fish must be moved exactly once'
        );
        for (const movement of action.payload.movements) {
          const destination = requireEntity(session.tubs, movement.destinationTubId, 'Destination tub');
          if (movement.sourceTubId === movement.destinationTubId) throw new DomainError('Source and destination tubs must differ');
          if (movement.sourceTubId) {
            const source = requireEntity(session.tubs, movement.sourceTubId, 'Source tub');
            if (!source.fishIds.includes(movement.fishId)) throw new DomainError('Fish is not assigned to the source tub', 409);
          }
          for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== movement.fishId);
          destination.fishIds.push(movement.fishId);
        }
        transfer.movements = action.payload.movements;
        transfer.checklist = action.payload.checklist;
      }

      transfer.status = 'completed';
      transfer.actualStartDate = action.payload.actualStartDate;
      transfer.completedDate = new Date().toISOString();
      transfer.completedByUserId = actor.id;
      transfer.notes = action.payload.notes;
      if (session.transfers.every((item) => item.status === 'completed')) session.status = 'completed';
      break;
    }
    case 'ADD_FISH_TO_SESSION': {
      const session = requireEntity(next.sessions, action.payload.sessionId, 'Session');
      if (session.status !== 'active') throw new DomainError('Fish can only be added to an active session', 409);
      const fish = requireEntity(next.fish, action.payload.fishId, 'Fish');
      if (fish.status !== 'alive') throw new DomainError('Only living fish can enter a session');
      if (next.sessions.some((candidate) => candidate.id !== session.id && candidate.status === 'active' && candidate.fishIds.includes(fish.id))) {
        throw new DomainError('Fish is already in an active session', 409);
      }
      if (!session.fishIds.includes(fish.id)) session.fishIds.push(fish.id);
      delete fish.holdingSince; // back into quarantine
      break;
    }
    case 'REMOVE_FISH_FROM_SESSION': {
      const session = requireEntity(next.sessions, action.payload.sessionId, 'Session');
      session.fishIds = session.fishIds.filter((fishId) => fishId !== action.payload.fishId);
      for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== action.payload.fishId);
      break;
    }
    case 'RECORD_MORTALITY': {
      const fish = requireEntity(next.fish, action.payload.fishId, 'Fish');
      if (action.payload.species !== fish.species || action.payload.ownerId !== fish.ownerId) {
        throw new DomainError('Mortality identity does not match the fish record');
      }
      if (action.payload.quantity > fish.quantity) throw new DomainError('Mortality quantity exceeds living quantity');
      const session = action.payload.sessionId
        ? requireEntity(next.sessions, action.payload.sessionId, 'Session')
        : undefined;
      if (session && !session.fishIds.includes(fish.id)) throw new DomainError('Fish is not in the mortality session', 409);
      if (action.payload.tubId && session) {
        const tub = requireEntity(session.tubs, action.payload.tubId, 'Tub');
        if (!tub.fishIds.includes(fish.id)) throw new DomainError('Fish is not in the mortality tub', 409);
      }
      next.mortalityLog = addUnique(next.mortalityLog, action.payload, 'Mortality log');
      fish.quantity -= action.payload.quantity;
      if (fish.quantity === 0) {
        fish.status = 'deceased';
        if (session) {
          session.fishIds = session.fishIds.filter((fishId) => fishId !== fish.id);
          for (const tub of session.tubs) tub.fishIds = tub.fishIds.filter((fishId) => fishId !== fish.id);
        }
      }
      break;
    }
    case 'DELETE_MORTALITY_LOG':
      next.mortalityLog = next.mortalityLog.filter((log) => log.id !== action.payload);
      break;
    case 'ADD_FISH_SPECIES':
      next.fishSpecies = addUnique(next.fishSpecies, action.payload, 'Fish species');
      break;
    case 'UPDATE_FISH_SPECIES':
      next.fishSpecies = replaceExisting(next.fishSpecies, action.payload, 'Fish species');
      break;
    case 'DELETE_FISH_SPECIES':
      next.fishSpecies = next.fishSpecies.filter((species) => species.id !== action.payload);
      break;
    default:
      throw new DomainError('Unsupported action');
  }
  return next;
}
