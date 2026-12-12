"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CandidateProfileUnlock = void 0;
const typeorm_1 = require("typeorm");
let CandidateProfileUnlock = class CandidateProfileUnlock {
};
exports.CandidateProfileUnlock = CandidateProfileUnlock;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], CandidateProfileUnlock.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'tenant_id', length: 64 }),
    __metadata("design:type", String)
], CandidateProfileUnlock.prototype, "tenantId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'candidate_id', length: 64 }),
    __metadata("design:type", String)
], CandidateProfileUnlock.prototype, "candidateId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'unlocked_by_user_id', type: 'varchar', length: 64, nullable: true }),
    __metadata("design:type", String)
], CandidateProfileUnlock.prototype, "unlockedByUserId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'action_type', type: 'varchar', length: 32, nullable: true }),
    __metadata("design:type", String)
], CandidateProfileUnlock.prototype, "actionType", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'unlocked_at', type: 'timestamp' }),
    __metadata("design:type", Date)
], CandidateProfileUnlock.prototype, "unlockedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'expires_at', type: 'timestamp' }),
    __metadata("design:type", Date)
], CandidateProfileUnlock.prototype, "expiresAt", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], CandidateProfileUnlock.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)(),
    __metadata("design:type", Date)
], CandidateProfileUnlock.prototype, "updatedAt", void 0);
exports.CandidateProfileUnlock = CandidateProfileUnlock = __decorate([
    (0, typeorm_1.Entity)('candidate_profile_unlocks'),
    (0, typeorm_1.Index)(['tenantId', 'candidateId'], { unique: true })
], CandidateProfileUnlock);
//# sourceMappingURL=candidate-profile-unlock.entity.js.map