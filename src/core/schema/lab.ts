import { z } from 'zod';
import { ReferenceSchema } from './reference.ts';
import { NodeType, SchemaPlatform } from './platform.ts';

const Interface = z.strictObject({
  name: z.string().min(1),
  ip: z.string().optional(),
  link: z.string().optional(),
  admin: z.enum(['up', 'down']).optional(),
});
const Route = z.strictObject({ dst: z.string().min(1), via: z.string().optional(), dev: z.string().optional() });
const Port = z.strictObject({ name: z.string().min(1), vlan: z.number().int().optional() });
const Service = z.strictObject({ port: z.number().int(), proto: z.enum(['tcp', 'udp']), state: z.string() });

export const LabNode = z.strictObject({
  id: z.string().min(1),
  type: NodeType,
  os: z.enum(['linux', 'ios', 'junos', 'fortios']),
  routing: z.literal('frr').optional(),
  hostname: z.string().optional(),
  shell: z.boolean().optional(),
  ip_forwarding: z.boolean().optional(),
  interfaces: z.array(Interface).optional(),
  routes: z.array(Route).optional(),
  ports: z.array(Port).optional(),
  services: z.array(Service).optional(),
});

const FaultApply = z.union([
  z.strictObject({ node: z.string(), remove_route: z.string() }),
  z.strictObject({ node: z.string(), set_route: Route }),
  z.strictObject({ node: z.string(), set_interface_admin: z.strictObject({ name: z.string(), admin: z.enum(['up', 'down']) }) }),
  z.strictObject({ node: z.string(), set_ip_forwarding: z.boolean() }),
]);

const Question = z.strictObject({
  prompt: z.string().min(1),
  choices: z.array(z.string()).min(2),
  answer: z.number().int().min(0),
});

const SolutionStep = z.strictObject({ node: z.string(), platform: SchemaPlatform.optional(), run: z.string().min(1) });

export const Fault = z.strictObject({
  id: z.string().min(1),
  apply: FaultApply,
  question: Question,
  solution: z.array(SolutionStep).min(1),
});

const Objective = z.discriminatedUnion('kind', [
  z.strictObject({
    id: z.string(), kind: z.literal('observation'), text: z.string(),
    assert: z.strictObject({ event: z.string(), node: z.string(), platform: SchemaPlatform, command: z.string() }),
  }),
  z.strictObject({
    id: z.string(), kind: z.literal('state'), text: z.string(),
    assert: z.strictObject({
      reachable: z.strictObject({ from: z.string(), to: z.string(), proto: z.string() }),
    }),
  }),
  z.strictObject({
    id: z.string(), kind: z.literal('question'), from_fault: z.boolean().optional(),
    text: z.string().optional(), question: Question.optional(),
  }),
]);

export const LabSchema = z
  .strictObject({
    fixture: z.boolean().optional(),
    id: z.string().min(1),
    title: z.string().min(1),
    stage: z.number().int().min(0),
    difficulty: z.number().int().min(1).max(5),
    est_minutes: z.number().nonnegative(),
    concepts: z.array(z.string()).min(1),
    platforms: z.array(SchemaPlatform),
    references: z.array(ReferenceSchema),
    story: z.string(),
    topology: z.strictObject({ nodes: z.array(LabNode).min(1) }),
    default_fault: z.string().min(1),
    fault_pool: z.array(Fault).min(1),
    objectives: z.array(Objective).min(1),
    hints: z.array(z.strictObject({ level: z.number().int().min(1), text: z.string() })),
    walkthrough: z.string().optional(),
    rubric: z.strictObject({ postmortem: z.array(z.string()) }).optional(),
  })
  .refine((l) => l.fault_pool.some((f) => f.id === l.default_fault), {
    path: ['default_fault'],
    message: 'default_fault must name a fault in fault_pool',
  });
export type Lab = z.infer<typeof LabSchema>;
