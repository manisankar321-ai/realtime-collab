import { useState, useEffect } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGetMe, useUpdateMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Loader2, User as UserIcon, Save } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export function SettingsPage() {
  const { data: user, isLoading } = useGetMe();
  const updateMe = useUpdateMe();
  const queryClient = useQueryClient();
  
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (user?.displayName) {
      setDisplayName(user.displayName);
    }
  }, [user]);

  const handleSave = () => {
    if (!displayName.trim()) return;
    
    updateMe.mutate(
      { data: { displayName } },
      {
        onSuccess: (updatedUser) => {
          toast.success("Profile updated successfully");
          queryClient.setQueryData(getGetMeQueryKey(), updatedUser);
        },
        onError: () => {
          toast.error("Failed to update profile");
        }
      }
    );
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto p-4 md:p-8 max-w-2xl space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your account preferences and profile.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              This is how others will see you in collaborative documents.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input 
                id="email" 
                value={user?.email || ""} 
                disabled 
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Your email cannot be changed here.</p>
            </div>
            
            <div className="flex flex-col space-y-2">
              <Label htmlFor="displayName">Display name</Label>
              <div className="flex gap-4">
                <div className="relative flex-1">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    id="displayName" 
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="pl-9"
                    placeholder="Your display name"
                  />
                </div>
                <Button 
                  onClick={handleSave} 
                  disabled={updateMe.isPending || displayName === user?.displayName || !displayName.trim()}
                >
                  {updateMe.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save
                </Button>
              </div>
            </div>
            
            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                Account created on {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "unknown date"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
