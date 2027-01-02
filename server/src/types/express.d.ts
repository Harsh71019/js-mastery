declare global {
  namespace Express {
    interface Request {
      userId: string
      branchbookOwnerId?: string
      branchbookTokenId?: string
    }
  }
}

export {}
