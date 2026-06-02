import { useState } from "react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useListDocuments, useGetDocumentsSummary, useCreateDocument, getListDocumentsQueryKey, getGetDocumentsSummaryQueryKey } from "@workspace/api-client-react";
import { Search, Plus, FileText, Users, Clock, Loader2, ArrowRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Link, useLocation } from "wouter";
import { useDebounce } from "@/hooks/use-debounce";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";

export function Dashboard() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [, setLocation] = useLocation();

  const { data: summary, isLoading: isLoadingSummary } = useGetDocumentsSummary();
  const { data: documents = [], isLoading: isLoadingDocs } = useListDocuments({ search: debouncedSearch || undefined });
  const createDoc = useCreateDocument();

  const handleCreateDocument = () => {
    createDoc.mutate(
      { data: { title: "Untitled Document", content: "" } },
      {
        onSuccess: (newDoc) => {
          setLocation(`/documents/${newDoc.id}`);
        }
      }
    );
  };

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <Layout>
      <div className="container mx-auto p-4 md:p-8 max-w-6xl space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Manage your documents and collaborations.</p>
          </div>
          <Button onClick={handleCreateDocument} disabled={createDoc.isPending} className="hover-elevate">
            {createDoc.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            New Document
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="shadow-sm border-border/50">
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Documents</p>
                <h3 className="text-3xl font-bold mt-1">
                  {isLoadingSummary ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : summary?.totalDocuments || 0}
                </h3>
              </div>
              <div className="bg-primary/10 p-3 rounded-xl text-primary">
                <FileText className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-sm border-border/50">
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Owned by you</p>
                <h3 className="text-3xl font-bold mt-1">
                  {isLoadingSummary ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : summary?.ownedDocuments || 0}
                </h3>
              </div>
              <div className="bg-accent/10 p-3 rounded-xl text-accent">
                <Users className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-sm border-border/50">
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Shared with me</p>
                <h3 className="text-3xl font-bold mt-1">
                  {isLoadingSummary ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : summary?.sharedWithMe || 0}
                </h3>
              </div>
              <div className="bg-blue-500/10 p-3 rounded-xl text-blue-600 dark:text-blue-400">
                <Users className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight w-full">All Documents</h2>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search documents..." 
                className="pl-9 bg-card"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {isLoadingDocs ? (
            <div className="flex justify-center items-center py-24">
              <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
            </div>
          ) : documents.length === 0 ? (
            <div className="bg-card border rounded-xl border-dashed p-12 text-center flex flex-col items-center justify-center">
              <div className="bg-primary/5 p-4 rounded-full mb-4">
                <FileText className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-medium mb-2">No documents found</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                {search ? "We couldn't find any documents matching your search." : "Get started by creating your first collaborative document."}
              </p>
              {!search && (
                <Button onClick={handleCreateDocument}>
                  Create your first document
                </Button>
              )}
            </div>
          ) : (
            <motion.div 
              variants={container}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <AnimatePresence>
                {documents.map((doc) => (
                  <motion.div key={doc.id} variants={item} layout>
                    <Link href={`/documents/${doc.id}`}>
                      <Card className="group h-full cursor-pointer hover:border-primary/50 hover:shadow-md transition-all duration-200 overflow-hidden relative">
                        <div className="absolute top-0 left-0 w-1 h-full bg-transparent group-hover:bg-primary transition-colors" />
                        <CardContent className="p-5 flex flex-col h-full">
                          <div className="flex items-start justify-between mb-4">
                            <h3 className="font-semibold text-lg line-clamp-1 group-hover:text-primary transition-colors">
                              {doc.title || "Untitled Document"}
                            </h3>
                            <Badge variant={doc.role === "owner" ? "default" : "secondary"} className="ml-2 capitalize shrink-0">
                              {doc.role}
                            </Badge>
                          </div>
                          
                          <div className="mt-auto space-y-3">
                            <div className="flex items-center text-sm text-muted-foreground">
                              <Users className="mr-2 h-4 w-4 shrink-0" />
                              <span className="truncate">Owner: {doc.ownerName}</span>
                            </div>
                            
                            <div className="flex items-center text-sm text-muted-foreground">
                              <Clock className="mr-2 h-4 w-4 shrink-0" />
                              <span>Updated {formatDistanceToNow(new Date(doc.updatedAt), { addSuffix: true })}</span>
                            </div>
                            
                            <div className="flex items-center justify-between pt-3 border-t mt-4 text-xs font-medium text-muted-foreground">
                              <div className="flex items-center gap-3">
                                {doc.collaboratorCount > 1 && (
                                  <span className="flex items-center" title="Collaborators">
                                    <Users className="mr-1 h-3 w-3" /> {doc.collaboratorCount}
                                  </span>
                                )}
                                {doc.activeEditors ? (
                                  <span className="flex items-center text-emerald-600 dark:text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded" title="Active now">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                                    {doc.activeEditors} active
                                  </span>
                                ) : null}
                              </div>
                              <span className="opacity-0 group-hover:opacity-100 transition-opacity text-primary flex items-center">
                                Open <ArrowRight className="ml-1 h-3 w-3" />
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>
    </Layout>
  );
}
